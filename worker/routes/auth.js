// Account routes: sign up, sign in (with optional TOTP), sessions, password
// changes, two-factor management and account deletion.

import {
    hashPassword,
    randomBytes,
    sha256,
    toBase32,
    toBase64Url,
    verifyPassword,
} from "../lib/crypto.js";
import { matchTotpCounter, otpauthUrl } from "../lib/totp.js";
import { error, json, nowIso, readJson } from "../lib/http.js";
import {
    clearSessionCookies,
    createSession,
    destroySession,
    destroyUserSessions,
    readPendingSession,
    readSession,
    setSessionCookie,
} from "../lib/sessions.js";

const USERNAME_PATTERN = /^[a-z0-9._-]{3,20}$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_FAILURES = 10;
const FAILURE_WINDOW_MINUTES = 15;
const RECOVERY_CODE_COUNT = 10;

const normalizeUsername = (value) => String(value ?? "").trim().toLowerCase();

const credentialProblem = (username, password) => {
    if (!USERNAME_PATTERN.test(username)) {
        return "Usernames are 3-20 characters using letters, numbers, dot, dash or underscore.";
    }
    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
        return `Passwords need at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    return null;
};

const publicUser = (row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name ?? row.displayName,
    totpEnabled: row.totp_enabled === 1 || row.totpEnabled === true,
    isAdmin: row.is_admin === 1 || row.isAdmin === true,
    createdAt: row.created_at ?? row.createdAt,
});

const clientIp = (request) => request.headers.get("cf-connecting-ip") ?? "local";

const getUserById = (env, id) =>
    env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();

const getUserByName = (env, username) =>
    env.DB.prepare("SELECT * FROM users WHERE username = ?")
        .bind(username)
        .first();

const recordAttempt = async (env, username, ip, success) => {
    await env.DB.prepare(
        `INSERT INTO login_attempts (id, username, ip, attempted_at, success)
         VALUES (?, ?, ?, ?, ?)`,
    )
        .bind(
            toBase64Url(randomBytes(12)),
            username,
            ip,
            nowIso(),
            success ? 1 : 0,
        )
        .run();
};

const tooManyFailures = async (env, username, ip) => {
    const since = new Date(
        Date.now() - FAILURE_WINDOW_MINUTES * 60000,
    ).toISOString();
    const row = await env.DB.prepare(
        `SELECT COUNT(*) AS failures FROM login_attempts
         WHERE attempted_at > ? AND success = 0 AND (username = ? OR ip = ?)`,
    )
        .bind(since, username, ip)
        .first();
    return (row?.failures ?? 0) >= MAX_FAILURES;
};

const hashRecoveryCode = (code) => sha256(code.replace(/[\s-]/g, "").toUpperCase());

const generateRecoveryCodes = () =>
    Array.from({ length: RECOVERY_CODE_COUNT }, () => {
        const raw = toBase32(randomBytes(8)).slice(0, 10);
        return `${raw.slice(0, 5)}-${raw.slice(5)}`;
    });

const storeRecoveryCodes = async (env, userId, codes) => {
    await env.DB.prepare("DELETE FROM recovery_codes WHERE user_id = ?")
        .bind(userId)
        .run();
    for (const code of codes) {
        await env.DB.prepare(
            "INSERT INTO recovery_codes (id, user_id, code_hash, used_at) VALUES (?, ?, ?, NULL)",
        )
            .bind(
                toBase64Url(randomBytes(12)),
                userId,
                toBase64Url(await hashRecoveryCode(code)),
            )
            .run();
    }
};

const consumeRecoveryCode = async (env, userId, code) => {
    const normalized = String(code ?? "")
        .replace(/[\s-]/g, "")
        .toUpperCase();
    if (!/^[A-Z2-7]{10}$/.test(normalized)) return false;
    const hash = toBase64Url(await hashRecoveryCode(normalized));
    const row = await env.DB.prepare(
        `SELECT id FROM recovery_codes
         WHERE user_id = ? AND code_hash = ? AND used_at IS NULL`,
    )
        .bind(userId, hash)
        .first();
    if (!row) return false;
    await env.DB.prepare("UPDATE recovery_codes SET used_at = ? WHERE id = ?")
        .bind(nowIso(), row.id)
        .run();
    return true;
};

const readBody = async (request) => {
    const { data, invalid, tooLarge } = await readJson(request);
    if (tooLarge) return { response: error("That request was too large.", 413) };
    if (invalid) return { response: error("Invalid JSON body.") };
    return { data };
};

const signup = async (request, env) => {
    const { data, response } = await readBody(request);
    if (response) return response;
    const username = normalizeUsername(data.username);
    const problem = credentialProblem(username, data.password);
    if (problem) return error(problem);
    if (await getUserByName(env, username)) {
        return error("That username is already taken.", 409);
    }
    const password = await hashPassword(data.password);
    const id = toBase64Url(randomBytes(12));
    const createdAt = nowIso();
    const displayName =
        String(data.displayName ?? "").trim().slice(0, 40) || username;
    await env.DB.prepare(
        `INSERT INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
        .bind(
            id,
            username,
            displayName,
            password.hash,
            password.salt,
            password.iterations,
            createdAt,
        )
        .run();
    const session = await createSession(env, id, "session");
    const body = json(
        {
            user: {
                id,
                username,
                displayName,
                totpEnabled: false,
                createdAt,
            },
        },
        201,
    );
    return setSessionCookie(request, body, session);
};

const login = async (request, env) => {
    const { data, response } = await readBody(request);
    if (response) return response;
    const username = normalizeUsername(data.username);
    const ip = clientIp(request);
    if (await tooManyFailures(env, username, ip)) {
        return error("Too many attempts. Please try again in a few minutes.", 429);
    }
    const user = await getUserByName(env, username);
    const ok =
        user !== null &&
        typeof data.password === "string" &&
        (await verifyPassword(data.password, {
            hash: user.password_hash,
            salt: user.password_salt,
            iterations: user.password_iterations,
        }));
    await recordAttempt(env, username, ip, ok);
    if (!ok) return error("Incorrect username or password.", 401);
    if (user.totp_enabled === 1) {
        const pending = await createSession(env, user.id, "pending");
        return setSessionCookie(request, json({ totpRequired: true }), pending);
    }
    const session = await createSession(env, user.id, "session");
    return setSessionCookie(request, json({ user: publicUser(user) }), session);
};

const loginTotp = async (request, env) => {
    const pending = await readPendingSession(request, env);
    if (!pending) {
        return error("That sign-in attempt expired. Please sign in again.", 401);
    }
    const { data, response } = await readBody(request);
    if (response) return response;
    const user = await getUserById(env, pending.user.id);
    if (!user) return error("Account not found.", 401);
    const code = String(data.code ?? "").trim();
    let accepted = false;
    if (user.totp_secret) {
        const counter = await matchTotpCounter(user.totp_secret, code);
        const last = user.totp_last_counter;
        if (counter !== null && (last === null || counter > last)) {
            await env.DB.prepare(
                "UPDATE users SET totp_last_counter = ? WHERE id = ?",
            )
                .bind(counter, user.id)
                .run();
            accepted = true;
        }
    }
    if (!accepted) accepted = await consumeRecoveryCode(env, user.id, code);
    if (!accepted) {
        return error("That code didn't match. Try the next one.", 401);
    }
    await destroySession(env, pending.sessionId);
    const session = await createSession(env, user.id, "session");
    const body = json({ user: publicUser(user) });
    clearSessionCookies(request, body);
    return setSessionCookie(request, body, session);
};

const logout = async (request, env) => {
    const session = await readSession(request, env);
    if (session) await destroySession(env, session.sessionId);
    const body = json({ ok: true });
    return clearSessionCookies(request, body);
};

const me = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    return json({ user: session.user });
};

const changePassword = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const user = await getUserById(env, session.user.id);
    const ok =
        typeof data.currentPassword === "string" &&
        (await verifyPassword(data.currentPassword, {
            hash: user.password_hash,
            salt: user.password_salt,
            iterations: user.password_iterations,
        }));
    if (!ok) return error("Your current password didn't match.", 401);
    const problem = credentialProblem(user.username, data.newPassword);
    if (problem) return error(problem);
    const password = await hashPassword(data.newPassword);
    await env.DB.prepare(
        "UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ? WHERE id = ?",
    )
        .bind(password.hash, password.salt, password.iterations, user.id)
        .run();
    await destroyUserSessions(env, user.id, { exceptId: session.sessionId });
    return json({ ok: true });
};

const totpSetup = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const user = await getUserById(env, session.user.id);
    if (user.totp_enabled === 1) {
        return error(
            "Two-factor is already on. Turn it off first to set it up again.",
            409,
        );
    }
    const secret = toBase32(randomBytes(20));
    await env.DB.prepare(
        "UPDATE users SET totp_secret = ?, totp_enabled = 0, totp_last_counter = NULL WHERE id = ?",
    )
        .bind(secret, user.id)
        .run();
    return json({ secret, otpauthUrl: otpauthUrl(secret, user.username) });
};

const totpEnable = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const user = await getUserById(env, session.user.id);
    if (!user.totp_secret) {
        return error("Start the two-factor setup first.", 409);
    }
    const counter = await matchTotpCounter(
        user.totp_secret,
        String(data.code ?? ""),
    );
    if (counter === null) {
        return error(
            "That code didn't match. Check your authenticator app.",
            401,
        );
    }
    await env.DB.prepare(
        "UPDATE users SET totp_enabled = 1, totp_last_counter = ? WHERE id = ?",
    )
        .bind(counter, user.id)
        .run();
    const recoveryCodes = generateRecoveryCodes();
    await storeRecoveryCodes(env, user.id, recoveryCodes);
    return json({ recoveryCodes });
};

const totpDisable = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const user = await getUserById(env, session.user.id);
    const ok =
        typeof data.password === "string" &&
        (await verifyPassword(data.password, {
            hash: user.password_hash,
            salt: user.password_salt,
            iterations: user.password_iterations,
        }));
    if (!ok) return error("Your password didn't match.", 401);
    await env.DB.prepare(
        "UPDATE users SET totp_secret = NULL, totp_enabled = 0, totp_last_counter = NULL WHERE id = ?",
    )
        .bind(user.id)
        .run();
    await env.DB.prepare("DELETE FROM recovery_codes WHERE user_id = ?")
        .bind(user.id)
        .run();
    return json({ ok: true });
};

const recoveryRegenerate = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const user = await getUserById(env, session.user.id);
    if (user.totp_enabled !== 1) {
        return error("Turn on two-factor first.", 409);
    }
    const ok =
        typeof data.password === "string" &&
        (await verifyPassword(data.password, {
            hash: user.password_hash,
            salt: user.password_salt,
            iterations: user.password_iterations,
        }));
    if (!ok) return error("Your password didn't match.", 401);
    const recoveryCodes = generateRecoveryCodes();
    await storeRecoveryCodes(env, user.id, recoveryCodes);
    return json({ recoveryCodes });
};

const verifyUserPassword = async (env, user, password) =>
    typeof password === "string" &&
    (await verifyPassword(password, {
        hash: user.password_hash,
        salt: user.password_salt,
        iterations: user.password_iterations,
    }));

const revokeAllSessions = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const user = await getUserById(env, session.user.id);
    if (!(await verifyUserPassword(env, user, data.password))) {
        return error("Your password didn't match.", 401);
    }
    await destroyUserSessions(env, user.id);
    const body = json({ ok: true });
    return clearSessionCookies(request, body);
};

const deleteAccount = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const user = await getUserById(env, session.user.id);
    if (!(await verifyUserPassword(env, user, data.password))) {
        return error("Your password didn't match.", 401);
    }
    await env.DB.prepare("DELETE FROM documents WHERE user_id = ?")
        .bind(user.id)
        .run();
    await env.DB.prepare("DELETE FROM recovery_codes WHERE user_id = ?")
        .bind(user.id)
        .run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?")
        .bind(user.id)
        .run();
    await env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id).run();
    const body = json({ ok: true });
    return clearSessionCookies(request, body);
};

const ROUTES = {
    "POST /api/auth/signup": signup,
    "POST /api/auth/login": login,
    "POST /api/auth/login/totp": loginTotp,
    "POST /api/auth/logout": logout,
    "GET /api/auth/me": me,
    "POST /api/auth/password": changePassword,
    "POST /api/auth/totp/setup": totpSetup,
    "POST /api/auth/totp/enable": totpEnable,
    "POST /api/auth/totp/disable": totpDisable,
    "POST /api/auth/recovery/regenerate": recoveryRegenerate,
    "POST /api/auth/sessions/revoke-all": revokeAllSessions,
    "DELETE /api/auth/account": deleteAccount,
};

export const handleAuth = (request, env, url) => {
    const handler = ROUTES[`${request.method} ${url.pathname}`];
    return handler ? handler(request, env) : null;
};
