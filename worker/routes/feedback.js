// Ideas & Bugs: the feedback board. Signed-in users post feature requests,
// bug reports and comments, reply to each other and vote. The owner (a user
// with is_admin) can set a status, raise or lower the priority and pin posts.

import { error, json, nowIso, readJson } from "../lib/http.js";
import { randomBytes, toBase64Url } from "../lib/crypto.js";
import { readSession } from "../lib/sessions.js";

const KINDS = ["feature", "bug", "comment"];
const STATUSES = ["new", "planned", "doing", "done", "declined"];
const MAX_TITLE = 120;
const MAX_BODY = 2000;
const MAX_REPLY = 1000;
const MAX_PRIORITY = 50;

const createId = () => toBase64Url(randomBytes(12));

const readBody = async (request) => {
    const { data, invalid, tooLarge } = await readJson(request);
    if (tooLarge) return { response: error("That was too large.", 413) };
    if (invalid) return { response: error("Invalid JSON body.") };
    return { data };
};

const postProblem = (kind, title, body) => {
    if (!KINDS.includes(kind)) {
        return "Pick a type: feature request, bug report or comment.";
    }
    if (!title) return "Give it a short title.";
    if (title.length > MAX_TITLE) {
        return `Titles can be up to ${MAX_TITLE} characters.`;
    }
    if (!body) return "Add a description so it can be understood later.";
    if (body.length > MAX_BODY) {
        return `Descriptions can be up to ${MAX_BODY} characters.`;
    }
    return null;
};

const replyProblem = (body) => {
    if (!body) return "Write a reply first.";
    if (body.length > MAX_REPLY) {
        return `Replies can be up to ${MAX_REPLY} characters.`;
    }
    return null;
};

const publicPost = (row) => ({
    id: row.id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    status: row.status,
    priority: row.priority ?? 0,
    pinned: (row.pinned ?? 0) === 1,
    createdAt: row.created_at ?? row.createdAt,
    updatedAt: row.updated_at ?? row.updatedAt,
    authorId: row.user_id ?? row.userId,
    authorName:
        row.author_name ?? row.authorName ?? row.author_username ?? "Someone",
    votes: row.votes ?? 0,
    myVote: (row.my_vote ?? 0) > 0,
    replies: row.replies ?? 0,
});

const publicReply = (row) => ({
    id: row.id,
    body: row.body,
    createdAt: row.created_at ?? row.createdAt,
    authorId: row.user_id ?? row.userId,
    authorName: row.author_name ?? row.authorName ?? "Someone",
});

const POST_COLUMNS = `f.*, u.username AS author_username, u.display_name AS author_name,
        (SELECT COUNT(*) FROM feedback_votes v WHERE v.post_id = f.id) AS votes,
        (SELECT COUNT(*) FROM feedback_votes v WHERE v.post_id = f.id AND v.user_id = ?) AS my_vote,
        (SELECT COUNT(*) FROM feedback_replies r WHERE r.post_id = f.id) AS replies`;

const loadPost = async (env, id, viewerId) => {
    const row = await env.DB.prepare(
        `SELECT ${POST_COLUMNS} FROM feedback f JOIN users u ON u.id = f.user_id
         WHERE f.id = ?`,
    )
        .bind(viewerId, id)
        .first();
    return row ?? null;
};

const isAdmin = (session) => session?.user?.isAdmin === true;

const listPosts = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in to read the ideas board.", 401);
    const { results } = await env.DB.prepare(
        `SELECT ${POST_COLUMNS} FROM feedback f JOIN users u ON u.id = f.user_id
         ORDER BY f.created_at DESC LIMIT 200`,
    )
        .bind(session.user.id)
        .all();
    return json({ posts: (results ?? []).map(publicPost) });
};

const createPost = async (request, env) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in to post an idea or a bug.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const kind = String(data.kind ?? "")
        .trim()
        .toLowerCase();
    const title = String(data.title ?? "").trim();
    const body = String(data.body ?? "").trim();
    const problem = postProblem(kind, title, body);
    if (problem) return error(problem);
    const id = createId();
    const at = nowIso();
    await env.DB.prepare(
        `INSERT INTO feedback (id, user_id, kind, title, body, status, priority, pinned, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'new', 0, 0, ?, ?)`,
    )
        .bind(id, session.user.id, kind, title, body, at, at)
        .run();
    return json(
        {
            post: publicPost({
                id,
                user_id: session.user.id,
                author_name: session.user.displayName,
                kind,
                title,
                body,
                status: "new",
                priority: 0,
                pinned: 0,
                created_at: at,
                updated_at: at,
            }),
        },
        201,
    );
};

const getPost = async (request, env, id) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in to read the ideas board.", 401);
    const row = await loadPost(env, id, session.user.id);
    if (!row) return error("That post is no longer there.", 404);
    const { results } = await env.DB.prepare(
        `SELECT r.*, u.username AS author_username, u.display_name AS author_name
         FROM feedback_replies r JOIN users u ON u.id = r.user_id
         WHERE r.post_id = ? ORDER BY r.created_at ASC`,
    )
        .bind(id)
        .all();
    return json({
        post: publicPost(row),
        replies: (results ?? []).map(publicReply),
    });
};

const toggleVote = async (request, env, id) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in to vote.", 401);
    const post = await env.DB.prepare("SELECT id FROM feedback WHERE id = ?")
        .bind(id)
        .first();
    if (!post) return error("That post is no longer there.", 404);
    const existing = await env.DB.prepare(
        "SELECT 1 AS found FROM feedback_votes WHERE post_id = ? AND user_id = ?",
    )
        .bind(id, session.user.id)
        .first();
    if (existing) {
        await env.DB.prepare(
            "DELETE FROM feedback_votes WHERE post_id = ? AND user_id = ?",
        )
            .bind(id, session.user.id)
            .run();
    } else {
        await env.DB.prepare(
            "INSERT INTO feedback_votes (post_id, user_id, created_at) VALUES (?, ?, ?)",
        )
            .bind(id, session.user.id, nowIso())
            .run();
    }
    const row = await env.DB.prepare(
        "SELECT COUNT(*) AS votes FROM feedback_votes WHERE post_id = ?",
    )
        .bind(id)
        .first();
    return json({ id, votes: row?.votes ?? 0, myVote: !existing });
};

const addReply = async (request, env, id) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in to reply.", 401);
    const { data, response } = await readBody(request);
    if (response) return response;
    const body = String(data.body ?? "").trim();
    const problem = replyProblem(body);
    if (problem) return error(problem);
    const post = await env.DB.prepare("SELECT id FROM feedback WHERE id = ?")
        .bind(id)
        .first();
    if (!post) return error("That post is no longer there.", 404);
    const reply = {
        id: createId(),
        post_id: id,
        user_id: session.user.id,
        author_name: session.user.displayName,
        body,
        created_at: nowIso(),
    };
    await env.DB.prepare(
        `INSERT INTO feedback_replies (id, post_id, user_id, body, created_at)
         VALUES (?, ?, ?, ?, ?)`,
    )
        .bind(reply.id, id, session.user.id, body, reply.created_at)
        .run();
    return json({ reply: publicReply(reply) }, 201);
};

const deleteReply = async (request, env, id, replyId) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in first.", 401);
    const reply = await env.DB.prepare(
        "SELECT id, user_id FROM feedback_replies WHERE id = ? AND post_id = ?",
    )
        .bind(replyId, id)
        .first();
    if (!reply) return error("That reply is no longer there.", 404);
    if (reply.user_id !== session.user.id && !isAdmin(session)) {
        return error("You can only delete your own replies.", 403);
    }
    await env.DB.prepare("DELETE FROM feedback_replies WHERE id = ?")
        .bind(replyId)
        .run();
    return json({ ok: true });
};

const deletePost = async (request, env, id) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in first.", 401);
    const post = await env.DB.prepare(
        "SELECT id, user_id FROM feedback WHERE id = ?",
    )
        .bind(id)
        .first();
    if (!post) return error("That post is no longer there.", 404);
    if (post.user_id !== session.user.id && !isAdmin(session)) {
        return error("You can only delete your own posts.", 403);
    }
    await env.DB.prepare("DELETE FROM feedback_replies WHERE post_id = ?")
        .bind(id)
        .run();
    await env.DB.prepare("DELETE FROM feedback_votes WHERE post_id = ?")
        .bind(id)
        .run();
    await env.DB.prepare("DELETE FROM feedback WHERE id = ?").bind(id).run();
    return json({ ok: true });
};

const adminUpdate = async (request, env, id) => {
    const session = await readSession(request, env);
    if (!session) return error("Sign in first.", 401);
    if (!isAdmin(session)) {
        return error("Only the owner can triage the board.", 403);
    }
    const { data, response } = await readBody(request);
    if (response) return response;
    const post = await env.DB.prepare("SELECT * FROM feedback WHERE id = ?")
        .bind(id)
        .first();
    if (!post) return error("That post is no longer there.", 404);
    const status =
        data.status === undefined ? post.status : String(data.status);
    if (!STATUSES.includes(status)) return error("Unknown status.");
    const priority = Number.isInteger(data.priority)
        ? Math.max(-MAX_PRIORITY, Math.min(MAX_PRIORITY, data.priority))
        : post.priority;
    const pinned =
        data.pinned === undefined ? post.pinned : data.pinned === true ? 1 : 0;
    await env.DB.prepare(
        "UPDATE feedback SET status = ?, priority = ?, pinned = ?, updated_at = ? WHERE id = ?",
    )
        .bind(status, priority, pinned, nowIso(), id)
        .run();
    const row = await loadPost(env, id, session.user.id);
    return json({ post: publicPost(row) });
};

const ROUTE_PREFIX = "/api/feedback";

export const handleFeedback = (request, env, url) => {
    const matches =
        url.pathname === ROUTE_PREFIX ||
        url.pathname.startsWith(`${ROUTE_PREFIX}/`);
    if (!matches) return null;
    const rest = url.pathname
        .slice(ROUTE_PREFIX.length)
        .replace(/^\/+|\/+$/g, "");
    const parts = rest ? rest.split("/") : [];
    const { method } = request;
    if (parts.length === 0) {
        if (method === "GET") return listPosts(request, env);
        if (method === "POST") return createPost(request, env);
        return null;
    }
    const [id, action, replyId] = parts;
    if (parts.length === 1) {
        if (method === "GET") return getPost(request, env, id);
        if (method === "DELETE") return deletePost(request, env, id);
        return null;
    }
    if (parts.length === 2 && method === "POST") {
        if (action === "vote") return toggleVote(request, env, id);
        if (action === "replies") return addReply(request, env, id);
        if (action === "admin") return adminUpdate(request, env, id);
        return null;
    }
    if (parts.length === 3 && action === "replies" && method === "DELETE") {
        return deleteReply(request, env, id, replyId);
    }
    return null;
};
