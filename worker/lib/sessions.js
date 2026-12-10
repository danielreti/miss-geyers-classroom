// Session handling: opaque tokens stored hashed in D1, delivered in an
// httpOnly cookie. "pending" sessions only allow finishing a 2FA login.

import { randomBytes, sha256, toBase64Url } from "./crypto.js";
import {
    PENDING_COOKIE,
    SESSION_COOKIE,
    addSeconds,
    cookieHeader,
    isSecureRequest,
    nowIso,
    parseCookies,
} from "./http.js";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;
const PENDING_TTL_SECONDS = 60 * 10;
/** A session is extended at most this often, so it follows active use. */
const SLIDE_AFTER_SECONDS = 60 * 60 * 24;

const createId = () => toBase64Url(randomBytes(12));

const tokenHash = async (token) => toBase64Url(await sha256(token));

export const createSession = async (env, userId, kind = "session") => {
    const token = toBase64Url(randomBytes(32));
    const ttl = kind === "pending" ? PENDING_TTL_SECONDS : SESSION_TTL_SECONDS;
    await env.DB.prepare(
        `INSERT INTO sessions (id, user_id, kind, token_hash, created_at, expires_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
        .bind(
            createId(),
            userId,
            kind,
            await tokenHash(token),
            nowIso(),
            addSeconds(ttl),
            nowIso(),
        )
        .run();
    return { token, ttl, kind };
};

export const setSessionCookie = (request, response, session) => {
    const name = session.kind === "pending" ? PENDING_COOKIE : SESSION_COOKIE;
    response.headers.append(
        "Set-Cookie",
        cookieHeader(name, session.token, {
            maxAge: session.ttl,
            secure: isSecureRequest(request),
        }),
    );
    return response;
};

export const clearSessionCookies = (request, response) => {
    const secure = isSecureRequest(request);
    for (const name of [SESSION_COOKIE, PENDING_COOKIE]) {
        response.headers.append(
            "Set-Cookie",
            cookieHeader(name, "", { maxAge: 0, secure }),
        );
    }
    return response;
};

const loadSession = async (request, env, kind) => {
    const name = kind === "pending" ? PENDING_COOKIE : SESSION_COOKIE;
    const token = parseCookies(request)[name];
    if (!token) return null;
    const row = await env.DB.prepare(
        `SELECT s.id AS session_id, s.user_id, s.expires_at, s.last_seen_at, s.kind,
                u.id, u.username, u.display_name, u.email, u.created_at,
                u.is_admin
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.kind = ?`,
    )
        .bind(await tokenHash(token), kind)
        .first();
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
        await env.DB.prepare("DELETE FROM sessions WHERE id = ?")
            .bind(row.session_id)
            .run();
        return null;
    }
    // Keep active sessions alive: signing in once should last as long as the
    // app keeps being used.
    if (
        kind === "session" &&
        Date.now() - new Date(row.last_seen_at).getTime() >
            SLIDE_AFTER_SECONDS * 1000
    ) {
        await env.DB.prepare(
            "UPDATE sessions SET expires_at = ?, last_seen_at = ? WHERE id = ?",
        )
            .bind(addSeconds(SESSION_TTL_SECONDS), nowIso(), row.session_id)
            .run();
    }
    return {
        sessionId: row.session_id,
        token,
        user: {
            id: row.user_id,
            username: row.username,
            displayName: row.display_name,
            email: row.email ?? null,
            isAdmin: row.is_admin === 1,
            createdAt: row.created_at,
        },
    };
};

export const readSession = (request, env) => loadSession(request, env, "session");
export const readPendingSession = (request, env) =>
    loadSession(request, env, "pending");

export const destroySession = async (env, sessionId) => {
    await env.DB.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
};

export const destroyUserSessions = async (env, userId, { exceptId } = {}) => {
    if (exceptId) {
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND id != ?")
            .bind(userId, exceptId)
            .run();
    } else {
        await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?")
            .bind(userId)
            .run();
    }
};
