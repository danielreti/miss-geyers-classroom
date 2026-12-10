// Per-account documents: one JSON blob per feature (whiteboard, planner,
// soundtrails, ...) with a revision counter for optimistic concurrency.

import { error, json, nowIso, readJson } from "../lib/http.js";
import { readSession } from "../lib/sessions.js";

const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;
const KEY_PATTERN = /^[a-z0-9-]{1,40}$/;

const documentKey = (pathname) => {
    const match = /^\/api\/documents\/([^/]+)$/.exec(pathname);
    if (!match) return null;
    try {
        return decodeURIComponent(match[1]);
    } catch {
        return null;
    }
};

const listDocuments = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { results } = await env.DB.prepare(
        "SELECT key, revision, updated_at FROM documents WHERE user_id = ? ORDER BY key",
    )
        .bind(session.user.id)
        .all();
    return json({
        documents: (results ?? []).map((row) => ({
            key: row.key,
            revision: row.revision,
            updatedAt: row.updated_at,
        })),
    });
};

const getDocument = async (request, env, key) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const row = await env.DB.prepare(
        "SELECT data, revision, updated_at FROM documents WHERE user_id = ? AND key = ?",
    )
        .bind(session.user.id, key)
        .first();
    if (!row) return error("No saved copy yet.", 404);
    return json({
        key,
        data: row.data,
        revision: row.revision,
        updatedAt: row.updated_at,
    });
};

const putDocument = async (request, env, key) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    const { data: body, invalid, tooLarge } = await readJson(request);
    if (tooLarge) return error("That document was too large.", 413);
    if (invalid) return error("Invalid JSON body.");
    const data =
        typeof body.data === "string" ? body.data : JSON.stringify(body.data ?? null);
    if (data.length > MAX_DOCUMENT_BYTES) {
        return error("That document was too large.", 413);
    }
    const baseRevision = Number.isInteger(body.baseRevision)
        ? body.baseRevision
        : null;
    const force = body.force === true;
    const row = await env.DB.prepare(
        "SELECT data, revision FROM documents WHERE user_id = ? AND key = ?",
    )
        .bind(session.user.id, key)
        .first();
    if (!row) {
        const updatedAt = nowIso();
        await env.DB.prepare(
            "INSERT INTO documents (user_id, key, data, revision, updated_at) VALUES (?, ?, ?, 1, ?)",
        )
            .bind(session.user.id, key, data, updatedAt)
            .run();
        return json({ key, revision: 1, updatedAt });
    }
    if (!force && baseRevision !== row.revision) {
        return json(
            { key, revision: row.revision, data: row.data, conflict: true },
            409,
        );
    }
    const revision = row.revision + 1;
    const updatedAt = nowIso();
    await env.DB.prepare(
        "UPDATE documents SET data = ?, revision = ?, updated_at = ? WHERE user_id = ? AND key = ?",
    )
        .bind(data, revision, updatedAt, session.user.id, key)
        .run();
    return json({ key, revision, updatedAt });
};

const deleteDocument = async (request, env, key) => {
    const session = await readSession(request, env);
    if (!session) return error("Not signed in.", 401);
    await env.DB.prepare(
        "DELETE FROM documents WHERE user_id = ? AND key = ?",
    )
        .bind(session.user.id, key)
        .run();
    return json({ ok: true });
};

export const handleDocuments = (request, env, url) => {
    if (url.pathname === "/api/documents") {
        if (request.method === "GET") return listDocuments(request, env);
        return null;
    }
    const key = documentKey(url.pathname);
    if (!key || !KEY_PATTERN.test(key)) return null;
    if (request.method === "GET") return getDocument(request, env, key);
    if (request.method === "PUT") return putDocument(request, env, key);
    if (request.method === "DELETE") return deleteDocument(request, env, key);
    return null;
};
