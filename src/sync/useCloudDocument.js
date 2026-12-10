import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, useAuth } from "../auth/auth-context.js";
import { hashString, readSyncMeta, writeSyncMeta } from "./sync.js";

const PUSH_DELAY_MS = 1500;

/**
 * Keeps one localStorage document in step with the signed-in account.
 *
 * - Signed out: nothing happens; the document just lives in localStorage.
 * - Signed in: pull on load/sign-in. If the account has no copy, the local
 *   copy is uploaded. If both sides changed, `conflict` is raised for the UI
 *   to resolve. Saves call `push` and are debounced with a revision check.
 */
export function useCloudDocument(key, { getLocal, applyRemote }) {
    const { user } = useAuth();
    const [conflict, setConflict] = useState(null);
    const [syncing, setSyncing] = useState(false);
    const timerRef = useRef(0);
    const getLocalRef = useRef(getLocal);
    const applyRemoteRef = useRef(applyRemote);
    getLocalRef.current = getLocal;
    applyRemoteRef.current = applyRemote;

    const pushNow = useCallback(
        async (data, { force = false } = {}) => {
            const entry = readSyncMeta()[key] ?? { revision: 0, hash: null };
            try {
                const saved = await apiRequest(`/api/documents/${key}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        data,
                        baseRevision: entry.revision || null,
                        force,
                    }),
                });
                writeSyncMeta(key, {
                    revision: saved.revision,
                    hash: hashString(data),
                });
                return true;
            } catch (caught) {
                if (caught.status === 409) {
                    setConflict({
                        data: caught.data?.data ?? null,
                        revision: caught.data?.revision ?? null,
                    });
                }
                return false;
            }
        },
        [key],
    );

    useEffect(() => {
        if (!user) return undefined;
        let cancelled = false;
        (async () => {
            setSyncing(true);
            try {
                const entry = readSyncMeta()[key] ?? {
                    revision: 0,
                    hash: null,
                };
                let remote = null;
                try {
                    remote = await apiRequest(`/api/documents/${key}`);
                } catch (caught) {
                    if (caught.status !== 404) return; // offline: stay local
                }
                if (cancelled) return;
                const local = getLocalRef.current();
                const localChanged =
                    Boolean(local) && hashString(local) !== entry.hash;
                if (!remote) {
                    if (local) await pushNow(local);
                    return;
                }
                if (remote.revision === entry.revision) {
                    if (localChanged && local) await pushNow(local);
                    return;
                }
                if (localChanged && local) {
                    setConflict({
                        data: remote.data,
                        revision: remote.revision,
                    });
                    return;
                }
                if (remote.data !== local) applyRemoteRef.current(remote.data);
                writeSyncMeta(key, {
                    revision: remote.revision,
                    hash: hashString(remote.data),
                });
            } finally {
                if (!cancelled) setSyncing(false);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [user, key, pushNow]);

    useEffect(() => () => window.clearTimeout(timerRef.current), []);

    /** Queue a save; the last call wins. */
    const push = useCallback(
        (data) => {
            if (!user) return;
            window.clearTimeout(timerRef.current);
            timerRef.current = window.setTimeout(() => {
                pushNow(data);
            }, PUSH_DELAY_MS);
        },
        [user, pushNow],
    );

    const keepLocal = useCallback(async () => {
        const local = getLocalRef.current();
        setConflict(null);
        if (local) await pushNow(local, { force: true });
    }, [pushNow]);

    const keepRemote = useCallback(() => {
        if (conflict && conflict.data !== null) {
            applyRemoteRef.current(conflict.data);
            writeSyncMeta(key, {
                revision: conflict.revision,
                hash: hashString(conflict.data),
            });
        }
        setConflict(null);
    }, [conflict, key]);

    return {
        conflict,
        syncing,
        signedIn: Boolean(user),
        push,
        keepLocal,
        keepRemote,
    };
}
