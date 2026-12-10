import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext, apiRequest } from "./auth-context.js";
import { clearDeviceDocuments } from "../sync/sync.js";

/** Remembers which account last used this device, so work never leaks across. */
const OWNER_KEY = "teachsuite.auth.owner";

const readOwner = () => {
    try {
        return localStorage.getItem(OWNER_KEY);
    } catch {
        return null;
    }
};

const writeOwner = (id) => {
    try {
        if (id) localStorage.setItem(OWNER_KEY, id);
        else localStorage.removeItem(OWNER_KEY);
    } catch {
        // private mode: nothing to remember
    }
};

export default function AuthProvider({ children }) {
    const [state, setState] = useState({ ready: false, user: null });

    const refresh = useCallback(async () => {
        try {
            const data = await apiRequest("/api/auth/me");
            setState({ ready: true, user: data.user });
        } catch {
            setState({ ready: true, user: null });
        }
    }, []);

    useEffect(() => {
        refresh();
    }, [refresh]);

    /** Emails a sign-in code. A username is only needed for a new account. */
    const requestCode = useCallback(
        (email, username) =>
            apiRequest("/api/auth/request-code", {
                method: "POST",
                body: JSON.stringify({ email, username }),
            }),
        [],
    );

    const verifyCode = useCallback(async (email, code, username) => {
        const data = await apiRequest("/api/auth/verify-code", {
            method: "POST",
            body: JSON.stringify({ email, code, username }),
        });
        // A different account signing in here must never pick up work left
        // behind by the last one.
        if (readOwner() !== data.user.id) clearDeviceDocuments();
        writeOwner(data.user.id);
        setState({ ready: true, user: data.user });
        return data.user;
    }, []);

    const signOut = useCallback(async () => {
        try {
            await apiRequest("/api/auth/logout", { method: "POST" });
        } catch {
            // even if the call fails, treat this device as signed out
        }
        // Nothing stays behind on a shared device.
        clearDeviceDocuments();
        writeOwner(null);
        setState({ ready: true, user: null });
    }, []);

    const value = useMemo(
        () => ({
            ...state,
            refresh,
            requestCode,
            verifyCode,
            signOut,
            setUser: (user) => setState({ ready: true, user }),
        }),
        [state, refresh, requestCode, verifyCode, signOut],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

