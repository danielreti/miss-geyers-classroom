// Small helpers for keeping local documents in step with the account.
// The sync metadata remembers the last revision and content hash we saw, so
// the next visit can tell which side changed while we were away.

const META_KEY = "gg-sync-v1";

export const readSyncMeta = () => {
    try {
        return JSON.parse(localStorage.getItem(META_KEY)) ?? {};
    } catch {
        return {};
    }
};

export const writeSyncMeta = (key, entry) => {
    try {
        const meta = readSyncMeta();
        meta[key] = entry;
        localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
        // storage unavailable — sync will fall back to prompting
    }
};

/** Fast content hash (djb2) — enough to spot local edits, not security. */
export const hashString = (value) => {
    let hash = 5381;
    for (let i = 0; i < value.length; i += 1) {
        hash = ((hash << 5) + hash + value.charCodeAt(i)) | 0;
    }
    return String(hash >>> 0);
};

export const readLocal = (key) => {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
};
