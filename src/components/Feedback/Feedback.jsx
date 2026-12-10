import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, useAuth } from "../../auth/auth-context.js";
import {
    FEEDBACK_KINDS,
    KIND_LABELS,
    MAX_BODY,
    MAX_TITLE,
    STATUSES,
    STATUS_LABELS,
    filterPosts,
    postProblem,
    replyProblem,
    sortPosts,
    timeAgo,
} from "./Feedback.logic.js";
import "./Feedback.css";

const FILTERS = [
    ["all", "All"],
    ["feature", "Features"],
    ["bug", "Bugs"],
    ["comment", "Comments"],
];

function NewPostForm({ onCreated, onError }) {
    const [kind, setKind] = useState("feature");
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        const problem = postProblem(kind, title, body);
        if (problem) {
            onError(problem);
            return;
        }
        setBusy(true);
        try {
            const data = await apiRequest("/api/feedback", {
                method: "POST",
                body: JSON.stringify({
                    kind,
                    title: title.trim(),
                    body: body.trim(),
                }),
            });
            setTitle("");
            setBody("");
            setKind("feature");
            onError("");
            onCreated(data.post);
        } catch (caught) {
            onError(caught.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <form className="feedback-new" onSubmit={submit}>
            <div
                className="feedback-kind-picker"
                role="radiogroup"
                aria-label="What kind of post is this?"
            >
                {FEEDBACK_KINDS.map((value) => (
                    <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={kind === value}
                        className={kind === value ? "active" : ""}
                        onClick={() => setKind(value)}
                    >
                        {KIND_LABELS[value]}
                    </button>
                ))}
            </div>
            <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="A short title"
                aria-label="Title"
                maxLength={MAX_TITLE}
            />
            <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                placeholder="What would you like, or what went wrong?"
                aria-label="Description"
                rows={4}
                maxLength={MAX_BODY}
            />
            <div className="feedback-actions">
                <button
                    type="submit"
                    className="feedback-btn primary"
                    disabled={busy}
                >
                    {busy ? "Posting…" : "Post"}
                </button>
            </div>
        </form>
    );
}

function AdminControls({ post, onUpdate }) {
    return (
        <div className="feedback-admin">
            <span>Triage</span>
            <label>
                Status
                <select
                    value={post.status}
                    onChange={(event) =>
                        onUpdate(post, { status: event.target.value })
                    }
                >
                    {STATUSES.map((status) => (
                        <option value={status} key={status}>
                            {STATUS_LABELS[status]}
                        </option>
                    ))}
                </select>
            </label>
            <span className="feedback-priority">
                Priority {post.priority}
                <button
                    type="button"
                    className="feedback-btn small"
                    aria-label="Raise priority"
                    title="Move up"
                    onClick={() =>
                        onUpdate(post, { priority: post.priority + 1 })
                    }
                >
                    ▲
                </button>
                <button
                    type="button"
                    className="feedback-btn small"
                    aria-label="Lower priority"
                    title="Move down"
                    onClick={() =>
                        onUpdate(post, { priority: post.priority - 1 })
                    }
                >
                    ▼
                </button>
            </span>
            <button
                type="button"
                className="feedback-btn small"
                onClick={() => onUpdate(post, { pinned: !post.pinned })}
            >
                {post.pinned ? "Unpin" : "Pin"}
            </button>
        </div>
    );
}

function PostCard({
    post,
    detail,
    open,
    user,
    onToggle,
    onVote,
    onDelete,
    onReply,
    onDeleteReply,
    onAdminUpdate,
}) {
    const [draft, setDraft] = useState("");
    const canDelete =
        Boolean(user) && (user.isAdmin || post.authorId === user.id);
    const replies = detail?.replies ?? [];

    const send = async (event) => {
        event.preventDefault();
        if (replyProblem(draft)) return;
        if (await onReply(post, draft.trim())) setDraft("");
    };

    return (
        <article className={`feedback-card${post.pinned ? " pinned" : ""}`}>
            <div className="feedback-votes">
                <button
                    type="button"
                    className={`feedback-vote${post.myVote ? " on" : ""}`}
                    aria-pressed={post.myVote}
                    title={post.myVote ? "Remove your vote" : "Vote for this"}
                    onClick={() => onVote(post)}
                >
                    ▲
                </button>
                <span className="feedback-vote-count">{post.votes}</span>
            </div>
            <div className="feedback-body">
                <div className="feedback-tags">
                    <span className={`feedback-kind ${post.kind}`}>
                        {KIND_LABELS[post.kind] ?? post.kind}
                    </span>
                    {post.status !== "new" && (
                        <span className={`feedback-status ${post.status}`}>
                            {STATUS_LABELS[post.status] ?? post.status}
                        </span>
                    )}
                    {post.pinned && <span className="feedback-pin">Pinned</span>}
                </div>
                <h3 className="feedback-title">{post.title}</h3>
                <p className="feedback-text">{post.body}</p>
                <p className="feedback-meta">
                    <span>{post.authorName}</span>
                    <span>·</span>
                    <span>{timeAgo(post.createdAt)}</span>
                    {post.replies > 0 && (
                        <>
                            <span>·</span>
                            <span>
                                {post.replies}{" "}
                                {post.replies === 1 ? "reply" : "replies"}
                            </span>
                        </>
                    )}
                </p>
                {user?.isAdmin && (
                    <AdminControls post={post} onUpdate={onAdminUpdate} />
                )}
                <div className="feedback-actions">
                    <button
                        type="button"
                        className="feedback-btn"
                        onClick={() => onToggle(post)}
                    >
                        {open
                            ? "Hide replies"
                            : post.replies > 0
                              ? `Show replies (${post.replies})`
                              : "Reply"}
                    </button>
                    {canDelete && (
                        <button
                            type="button"
                            className="feedback-btn danger"
                            onClick={() => onDelete(post)}
                        >
                            Delete
                        </button>
                    )}
                </div>
                {open && (
                    <div className="feedback-replies">
                        {detail === undefined && (
                            <p className="feedback-hint">Loading replies…</p>
                        )}
                        {replies.map((reply) => (
                            <div className="feedback-reply" key={reply.id}>
                                <p className="feedback-reply-text">
                                    {reply.body}
                                </p>
                                <p className="feedback-meta">
                                    <span>{reply.authorName}</span>
                                    <span>·</span>
                                    <span>{timeAgo(reply.createdAt)}</span>
                                    {(user?.isAdmin ||
                                        reply.authorId === user?.id) && (
                                        <button
                                            type="button"
                                            className="feedback-reply-delete"
                                            onClick={() =>
                                                onDeleteReply(post, reply)
                                            }
                                        >
                                            Delete
                                        </button>
                                    )}
                                </p>
                            </div>
                        ))}
                        <form className="feedback-reply-form" onSubmit={send}>
                            <textarea
                                value={draft}
                                onChange={(event) =>
                                    setDraft(event.target.value)
                                }
                                placeholder="Add a reply"
                                aria-label={`Reply to ${post.title}`}
                                rows={2}
                            />
                            <button
                                type="submit"
                                className="feedback-btn primary"
                            >
                                Reply
                            </button>
                        </form>
                    </div>
                )}
            </div>
        </article>
    );
}

export default function Feedback() {
    const { user, ready } = useAuth();
    const [posts, setPosts] = useState([]);
    const [details, setDetails] = useState({});
    const [openId, setOpenId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [kindFilter, setKindFilter] = useState("all");
    const [sortMode, setSortMode] = useState("top");

    const load = useCallback(async () => {
        if (!user) {
            setPosts([]);
            setDetails({});
            setOpenId(null);
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const data = await apiRequest("/api/feedback");
            setPosts(data.posts ?? []);
            setError("");
        } catch (caught) {
            setError(caught.message);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        load();
    }, [load]);

    const openPost = async (post) => {
        if (openId === post.id) {
            setOpenId(null);
            return;
        }
        setOpenId(post.id);
        if (details[post.id]) return;
        try {
            const data = await apiRequest(`/api/feedback/${post.id}`);
            setDetails((current) => ({ ...current, [post.id]: data }));
        } catch (caught) {
            setError(caught.message);
        }
    };

    const vote = async (post) => {
        try {
            const data = await apiRequest(`/api/feedback/${post.id}/vote`, {
                method: "POST",
            });
            setPosts((current) =>
                current.map((item) =>
                    item.id === post.id
                        ? { ...item, votes: data.votes, myVote: data.myVote }
                        : item,
                ),
            );
        } catch (caught) {
            setError(caught.message);
        }
    };

    const addReply = async (post, body) => {
        try {
            const data = await apiRequest(`/api/feedback/${post.id}/replies`, {
                method: "POST",
                body: JSON.stringify({ body }),
            });
            setDetails((current) => {
                const existing = current[post.id] ?? { post, replies: [] };
                return {
                    ...current,
                    [post.id]: {
                        post: existing.post ?? post,
                        replies: [...(existing.replies ?? []), data.reply],
                    },
                };
            });
            setPosts((current) =>
                current.map((item) =>
                    item.id === post.id
                        ? { ...item, replies: (item.replies ?? 0) + 1 }
                        : item,
                ),
            );
            return true;
        } catch (caught) {
            setError(caught.message);
            return false;
        }
    };

    const removeReply = async (post, target) => {
        if (!window.confirm("Delete this reply?")) return;
        try {
            await apiRequest(`/api/feedback/${post.id}/replies/${target.id}`, {
                method: "DELETE",
            });
            setDetails((current) => ({
                ...current,
                [post.id]: {
                    ...current[post.id],
                    replies: (current[post.id]?.replies ?? []).filter(
                        (item) => item.id !== target.id,
                    ),
                },
            }));
            setPosts((current) =>
                current.map((item) =>
                    item.id === post.id
                        ? {
                              ...item,
                              replies: Math.max(0, (item.replies ?? 1) - 1),
                          }
                        : item,
                ),
            );
        } catch (caught) {
            setError(caught.message);
        }
    };

    const removePost = async (post) => {
        if (
            !window.confirm(
                `Delete "${post.title}"? Its votes and replies go too.`,
            )
        ) {
            return;
        }
        try {
            await apiRequest(`/api/feedback/${post.id}`, { method: "DELETE" });
            setPosts((current) =>
                current.filter((item) => item.id !== post.id),
            );
            setOpenId(null);
            setNotice("Post deleted.");
        } catch (caught) {
            setError(caught.message);
        }
    };

    const adminUpdate = async (post, patch) => {
        try {
            const data = await apiRequest(`/api/feedback/${post.id}/admin`, {
                method: "POST",
                body: JSON.stringify(patch),
            });
            setPosts((current) =>
                current.map((item) => (item.id === post.id ? data.post : item)),
            );
        } catch (caught) {
            setError(caught.message);
        }
    };

    const created = (post) => {
        setPosts((current) => [post, ...current]);
        setNotice("Posted — thanks!");
    };

    const visible = useMemo(
        () => sortPosts(filterPosts(posts, kindFilter), sortMode),
        [posts, kindFilter, sortMode],
    );

    return (
        <main className="feedback-page">
            <header className="feedback-head">
                <h2>Ideas &amp; Bugs</h2>
                <p className="feedback-hint">
                    Request a feature, report a bug or leave a comment — then
                    vote for what matters most.
                    {user
                        ? " Everyone signed in sees the same board."
                        : " Sign in to post and vote."}
                </p>
            </header>

            {error && (
                <p className="feedback-error" role="alert">
                    {error}
                </p>
            )}
            {notice && !error && (
                <p className="feedback-notice" role="status">
                    {notice}
                </p>
            )}

            {!ready ? (
                <p className="feedback-hint">Loading…</p>
            ) : !user ? (
                <section className="feedback-card signin">
                    <p className="feedback-text">
                        The board is for signed-in users, so every vote counts
                        once and posts have a name on them.
                    </p>
                    <Link className="feedback-btn primary" to="/account">
                        Sign in or create an account
                    </Link>
                </section>
            ) : (
                <>
                    <NewPostForm onCreated={created} onError={setError} />
                    <div className="feedback-toolbar">
                        <div
                            className="feedback-filters"
                            role="tablist"
                            aria-label="Filter by type"
                        >
                            {FILTERS.map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    role="tab"
                                    aria-selected={kindFilter === value}
                                    className={
                                        kindFilter === value ? "active" : ""
                                    }
                                    onClick={() => setKindFilter(value)}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        <label className="feedback-sort">
                            Sort
                            <select
                                value={sortMode}
                                onChange={(event) =>
                                    setSortMode(event.target.value)
                                }
                            >
                                <option value="top">Top voted</option>
                                <option value="new">Newest</option>
                                {user.isAdmin && (
                                    <option value="priority">
                                        My priority
                                    </option>
                                )}
                            </select>
                        </label>
                    </div>
                    {loading ? (
                        <p className="feedback-hint">Loading the board…</p>
                    ) : visible.length === 0 ? (
                        <p className="feedback-empty">
                            Nothing here yet — be the first to post.
                        </p>
                    ) : (
                        <div className="feedback-list">
                            {visible.map((post) => (
                                <PostCard
                                    key={post.id}
                                    post={post}
                                    detail={details[post.id]}
                                    open={openId === post.id}
                                    user={user}
                                    onToggle={openPost}
                                    onVote={vote}
                                    onDelete={removePost}
                                    onReply={addReply}
                                    onDeleteReply={removeReply}
                                    onAdminUpdate={adminUpdate}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}
        </main>
    );
}
