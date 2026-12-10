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

const DOCUMENTS_CLEARED_EVENT = "gg-documents-cleared";
/** Marks a device that has had the one-off clean slate applied. */
const CLEAN_SLATE_KEY = "gg-clean-slate-v1";

/**
 * Every document the app syncs, with the name it syncs under and the key it is
 * kept at on this device. A new account starts blank, so none of these are
 * inherited, and "reset this device" clears the lot.
 */
const DEVICE_DOCUMENTS = [
    { sync: "whiteboard", local: "gg-whiteboard" },
    { sync: "planner", local: "gg-planner-v1" },
    { sync: "soundtrails", local: "soundtrails-v1" },
    { sync: "student-lists", local: "gg-student-lists-v1" },
];

/** Device keys that are not documents: which list was picked, and so on. */
const DEVICE_ONLY_KEYS = ["gg-student-lists-selected"];

/** The picker and group maker keep their rules in cookies, not storage. */
const clearRulesCookies = () => {
    if (typeof document === "undefined") return;
    for (const cookie of document.cookie.split(";")) {
        const name = cookie.split("=")[0].trim();
        if (name.startsWith("groupmaker_rules_")) {
            document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
        }
    }
};

/**
 * Forgets this device's copies of every document and the revisions they were
 * synced at, so nothing is left behind and nothing gets pushed back up. The
 * student lists provider listens for the event and empties its own state too.
 */
export const clearDeviceDocuments = () => {
    const meta = readSyncMeta();
    for (const { sync, local } of DEVICE_DOCUMENTS) {
        try {
            localStorage.removeItem(local);
        } catch {
            // storage off - nothing to clear
        }
        delete meta[sync];
    }
    for (const key of DEVICE_ONLY_KEYS) {
        try {
            localStorage.removeItem(key);
        } catch {
            // storage off - nothing to clear
        }
    }
    try {
        localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
        // storage off - the next pull simply takes the account's copy
    }
    clearRulesCookies();
    window.dispatchEvent(new Event(DOCUMENTS_CLEARED_EVENT));
};

/** Subscribes to "this device's documents were just cleared". */
export const onDocumentsCleared = (handler) => {
    window.addEventListener(DOCUMENTS_CLEARED_EVENT, handler);
    return () => window.removeEventListener(DOCUMENTS_CLEARED_EVENT, handler);
};

/**
 * One-off tidy-up for devices used before the app started blank: earlier
 * builds shipped a built-in class list and kept every document here. The first
 * load after this change clears whatever is stored - signed in or not - and
 * marks the device done, so it never happens again. A fresh device has nothing
 * to clear and simply takes the mark.
 */
export const clearOldDeviceData = () => {
    try {
        if (localStorage.getItem(CLEAN_SLATE_KEY)) return;
    } catch {
        return; // storage off - there is nothing stored to clear
    }
    clearDeviceDocuments();
    try {
        localStorage.setItem(CLEAN_SLATE_KEY, "1");
    } catch {
        // storage off - it will simply try again next time
    }
};
