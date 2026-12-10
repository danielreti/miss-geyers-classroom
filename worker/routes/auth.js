// Account routes. Signing in is passwordless: you ask for a one-time code,
// it is emailed to the account's address, and you type it back. Sessions and
// the account's own settings live here too.

import {
    addSeconds,
    error,
    json,
    nowIso,
    readJson,
} from "../lib/http.js";
import { randomBytes, sha256, toBase64Url } from "../lib/crypto.js";
import {
    clearSessionCookies,
    createSession,
    destroySession,
    destroyUserSessions,
    readSession,
    setSessionCookie,
} from "../lib/sessions.js";
import { sendLoginCode } from "../lib/email.js";
import {
    CODE_LENGTH,
    CODE_TTL_MINUTES,
    codeExpired,
    codeFromBytes,
    emailProblem,
    normalizeEmail,
    resendBlocked,
    tooManyAttempts,
    tooManyToday,
    usernameProblem,
} from "../lib/otp.js";

const publicUser = (row) => ({
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    email: row.email ?? null,
    isAdmin: row.is_admin === 1,
    createdAt: row.created_at,
});

const readBody = async (request) => {
    const parsed = await readJson(request);
    if (parsed.tooLarge) {
        return { response: error("That request was too large.", 413) };
    }
    if (parsed.invalid) return { response: error("Send a JSON body.") };
    return { data: parsed.data ?? {} };
};

const getUserById = (env, id) =>
    env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(id).first();

const getUserByEmail = (env, email) =>
    env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();

const getUserByName = (env, username) =>
    env.DB.prepare("SELECT * FROM users WHERE username = ?")
        .bind(username)
        .first();

const hash = async (code) => toBase64Url(await sha256(code));

/** Stores a fresh code and returns it, or null if randomness failed. */
const storeCode = async (env, email) => {
    const code = codeFromBytes(randomBytes(8));
    if (!code) return null;
    await env.DB.prepare(
        `INSERT INTO login_codes
             (id, email, code_hash, created_at, expires_at, attempts, consumed_at)
         VALUES (?, ?, ?, ?, ?, 0, NULL)`,
    )
        .bind(
            toBase64Url(randomBytes(12)),
            email,
            await hash(code),
            nowIso(),
            addSeconds(CODE_TTL_MINUTES * 60),
        )
        .run();
    return code;
};

/**
 * POST /api/auth/request-code { email, username? }
 *
 * Emails a sign-in code. The username is only needed when the address has no
 * account yet - that is the moment an account gets made, on verify.
 */
const requestCode = async (request, env) => {
    const { data, response } = await readBody(request);
    if (response) return response;

    const email = normalizeEmail(data.email);
    const problem = emailProblem(email);
    if (problem) return error(problem);

    const existing = await getUserByEmail(env, email);
    if (!existing) {
        const username = String(data.username ?? "")
            .trim()
            .toLowerCase();
        if (!username) {
            return error(
                "No account uses that address yet. Create one - pick a username too.",
                404,
            );
        }
        const usernameIssue = usernameProblem(username);
        if (usernameIssue) return error(usernameIssue);
        if (await getUserByName(env, username)) {
            return error(
                "That username is taken. Pick another, or sign in if you already have an account.",
                409,
            );
        }
    }

    const last = await env.DB.prepare(
        "SELECT created_at FROM login_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1",
    )
        .bind(email)
        .first();
    if (last && resendBlocked(last.created_at)) {
        return error(
            "A code was just sent. Wait a minute before asking for another.",
            429,
        );
    }

    const sentToday = await env.DB.prepare(
        "SELECT COUNT(*) AS sent FROM login_codes WHERE email = ? AND created_at > ?",
    )
        .bind(email, addSeconds(-24 * 60 * 60))
        .first();
    if (tooManyToday(sentToday?.sent)) {
        return error("That is a lot of codes for one day. Try again tomorrow.", 429);
    }

    const code = await storeCode(env, email);
    if (!code) return error("Could not make a code. Try again.", 500);
    await sendLoginCode(env, email, code);

    return json({ sent: true, newAccount: !existing });
};

/**
 * POST /api/auth/verify-code { email, code, username? }
 *
 * Checks the code and signs in. If the address has no account yet this is
 * where the account gets made - the username comes from the same form.
 */
const verifyCode = async (request, env) => {
    const { data, response } = await readBody(request);
    if (response) return response;

    const email = normalizeEmail(data.email);
    const problem = emailProblem(email);
    if (problem) return error(problem);

    const code = String(data.code ?? "").replace(/\D/g, "");
    if (code.length !== CODE_LENGTH) {
        return error(`Enter the ${CODE_LENGTH}-digit code from the email.`);
    }

    const row = await env.DB.prepare(
        `SELECT * FROM login_codes
         WHERE email = ? AND consumed_at IS NULL
         ORDER BY created_at DESC LIMIT 1`,
    )
        .bind(email)
        .first();
    if (!row) {
        return error("Ask for a new code - that one is no longer valid.", 401);
    }
    if (codeExpired(row.expires_at)) {
        return error("That code has expired. Ask for a new one.", 401);
    }
    if (tooManyAttempts(row.attempts)) {
        return error("Too many tries for that code. Ask for a new one.", 401);
    }
    if ((await hash(code)) !== row.code_hash) {
        await env.DB.prepare(
            "UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?",
        )
            .bind(row.id)
            .run();
        return error(
            "That code did not match. Check the email and try again.",
            401,
        );
    }
    let user = await getUserByEmail(env, email);
    let newUsername = null;
    if (!user) {
        const username = String(data.username ?? "")
            .trim()
            .toLowerCase();
        const usernameIssue = usernameProblem(username);
        if (usernameIssue) return error(usernameIssue);
        if (await getUserByName(env, username)) {
            return error(
                "That username was taken while you were signing in. Pick another and ask for a new code.",
                409,
            );
        }
        newUsername = username;
    }

    // The code is only spent once everything else has checked out.
    await env.DB.prepare("UPDATE login_codes SET consumed_at = ? WHERE id = ?")
        .bind(nowIso(), row.id)
        .run();

    if (!user) {
        await env.DB.prepare(
            `INSERT INTO users
                 (id, username, display_name, email, password_hash, password_salt,
                  password_iterations, created_at, is_admin)
             VALUES (?, ?, ?, ?, '', '', 0, ?, 0)`,
        )
            .bind(
                toBase64Url(randomBytes(12)),
                newUsername,
                newUsername,
                email,
                nowIso(),
            )
            .run();
        user = await getUserByEmail(env, email);
    }

    const session = await createSession(env, user.id);
    return setSessionCookie(request, json({ user: publicUser(user) }), session);
};

/** GET /api/auth/me */
const me = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const user = await getUserById(env, session.user.id);
    if (!user) return error("Not signed in.", 401);
    return json({ user: publicUser(user) });
};

/** POST /api/auth/logout */
const logout = async (request, env) => {
    const session = await readSession(request, env);
    if (session) await destroySession(env, session.sessionId);
    return clearSessionCookies(request, json({ ok: true }));
};

/** POST /api/auth/sessions/revoke-all - sign out everywhere else. */
const revokeAllSessions = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    await destroyUserSessions(env, session.user.id, {
        exceptId: session.sessionId,
    });
    return json({ ok: true });
};

/** DELETE /api/auth/account - the account and everything in it. */
const deleteAccount = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    if (session.user.isAdmin) {
        return error("The owner's account cannot be deleted from the app.", 403);
    }
    const id = session.user.id;
    await env.DB.batch([
        env.DB.prepare(
            "DELETE FROM feedback_votes WHERE post_id IN (SELECT id FROM feedback WHERE user_id = ?)",
        ).bind(id),
        env.DB.prepare(
            "DELETE FROM feedback_replies WHERE post_id IN (SELECT id FROM feedback WHERE user_id = ?)",
        ).bind(id),
        env.DB.prepare("DELETE FROM feedback_votes WHERE user_id = ?").bind(id),
        env.DB.prepare("DELETE FROM feedback_replies WHERE user_id = ?").bind(id),
        env.DB.prepare("DELETE FROM feedback WHERE user_id = ?").bind(id),
        env.DB.prepare("DELETE FROM documents WHERE user_id = ?").bind(id),
        env.DB.prepare("DELETE FROM login_codes WHERE email = ?").bind(
            session.user.email ?? "",
        ),
        env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id),
        env.DB.prepare("DELETE FROM users WHERE id = ?").bind(id),
    ]);
    return clearSessionCookies(request, json({ ok: true }));
};

/**
 * POST /api/auth/admin/code { email } - the owner's safety net: mint a code
 * for any account and hand it over directly instead of emailing it.
 */
const adminCode = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    if (!session.user.isAdmin) return error("Only the owner can do that.", 403);
    const { data, response } = await readBody(request);
    if (response) return response;
    const email = normalizeEmail(data.email);
    const problem = emailProblem(email);
    if (problem) return error(problem);
    if (!(await getUserByEmail(env, email))) {
        return error("No account uses that address.", 404);
    }
    const code = await storeCode(env, email);
    if (!code) return error("Could not make a code. Try again.", 500);
    return json({ code });
};

const ROUTES = {
    "POST /api/auth/request-code": requestCode,
    "POST /api/auth/verify-code": verifyCode,
    "POST /api/auth/admin/code": adminCode,
    "GET /api/auth/me": me,
    "POST /api/auth/logout": logout,
    "POST /api/auth/sessions/revoke-all": revokeAllSessions,
    "DELETE /api/auth/account": deleteAccount,
};

const PREFIX = "/api/auth/";

export const handleAuth = async (request, env) => {
    const { pathname } = new URL(request.url);
    // Not an auth path: leave it for the other routers.
    if (!pathname.startsWith(PREFIX)) return null;
    const handler = ROUTES[`${request.method} ${pathname}`];
    if (!handler) return error("Not found.", 404);
    return handler(request, env);
};
