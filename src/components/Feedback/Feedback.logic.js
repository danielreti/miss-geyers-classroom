// Pure helpers for the Ideas & Bugs board: validation, filtering and the
// orderings the page offers. Kept free of React so it can be exercised with
// Node, like the other *.logic.js modules.

export const FEEDBACK_KINDS = ["feature", "bug", "comment"];

export const KIND_LABELS = {
    feature: "Feature request",
    bug: "Bug report",
    comment: "Comment",
};

export const STATUSES = ["new", "planned", "doing", "done", "declined"];

export const STATUS_LABELS = {
    new: "New",
    planned: "Planned",
    doing: "In progress",
    done: "Done",
    declined: "Not planned",
};

export const MAX_TITLE = 120;
export const MAX_BODY = 2000;
export const MAX_REPLY = 1000;

export const postProblem = (kind, title, body) => {
    const cleanTitle = String(title ?? "").trim();
    const cleanBody = String(body ?? "").trim();
    if (!FEEDBACK_KINDS.includes(kind)) {
        return "Pick a type: feature request, bug report or comment.";
    }
    if (!cleanTitle) return "Give it a short title.";
    if (cleanTitle.length > MAX_TITLE) {
        return `Titles can be up to ${MAX_TITLE} characters.`;
    }
    if (!cleanBody) return "Add a description so it can be understood later.";
    if (cleanBody.length > MAX_BODY) {
        return `Descriptions can be up to ${MAX_BODY} characters.`;
    }
    return null;
};

export const replyProblem = (body) => {
    const clean = String(body ?? "").trim();
    if (!clean) return "Write a reply first.";
    if (clean.length > MAX_REPLY) {
        return `Replies can be up to ${MAX_REPLY} characters.`;
    }
    return null;
};

export const filterPosts = (posts, kind) =>
    kind === "all" ? posts : posts.filter((post) => post.kind === kind);

const createdAt = (post) => new Date(post.createdAt ?? 0).getTime() || 0;

/** Top voted, newest, or the owner's priority order. Pinned posts lead. */
export const sortPosts = (posts, mode) => {
    const copy = [...posts];
    copy.sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) {
            return a.pinned ? -1 : 1;
        }
        if (mode === "priority" && (b.priority ?? 0) !== (a.priority ?? 0)) {
            return (b.priority ?? 0) - (a.priority ?? 0);
        }
        if (mode === "top" && (b.votes ?? 0) !== (a.votes ?? 0)) {
            return (b.votes ?? 0) - (a.votes ?? 0);
        }
        return createdAt(b) - createdAt(a);
    });
    return copy;
};

export const timeAgo = (value, now = Date.now()) => {
    const then = new Date(value ?? 0).getTime();
    if (!Number.isFinite(then) || then === 0) return "";
    const seconds = Math.max(0, Math.round((now - then) / 1000));
    if (seconds < 60) return "just now";
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} hours ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days} days ago`;
    return new Date(then).toLocaleDateString();
};
