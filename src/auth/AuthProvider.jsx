import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext, apiRequest } from "./auth-context.js";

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

    const signIn = useCallback(async (username, password) => {
        const data = await apiRequest("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ username, password }),
        });
        if (data.totpRequired) return { totpRequired: true };
        setState({ ready: true, user: data.user });
        return { totpRequired: false };
    }, []);

    const submitTotp = useCallback(async (code) => {
        const data = await apiRequest("/api/auth/login/totp", {
            method: "POST",
            body: JSON.stringify({ code }),
        });
        setState({ ready: true, user: data.user });
    }, []);

    const signUp = useCallback(async (username, password) => {
        const data = await apiRequest("/api/auth/signup", {
            method: "POST",
            body: JSON.stringify({ username, password }),
        });
        setState({ ready: true, user: data.user });
    }, []);

    const signOut = useCallback(async () => {
        try {
            await apiRequest("/api/auth/logout", { method: "POST" });
        } catch {
            // even if the call fails, treat this device as signed out
        }
        setState({ ready: true, user: null });
    }, []);

    const value = useMemo(
        () => ({
            ...state,
            refresh,
            signIn,
            submitTotp,
            signUp,
            signOut,
            setUser: (user) => setState({ ready: true, user }),
        }),
        [state, refresh, signIn, submitTotp, signUp, signOut],
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
