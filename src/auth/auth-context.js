import { createContext, useContext } from "react";

export const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const apiRequest = async (path, options = {}) => {
    const response = await fetch(path, {
        ...options,
        headers: options.body
            ? { "Content-Type": "application/json", ...options.headers }
            : options.headers,
    });
    let data = null;
    try {
        data = await response.json();
    } catch {
        data = null;
    }
    if (!response.ok) {
        const error = new Error(data?.error ?? "Something went wrong.");
        error.status = response.status;
        error.data = data;
        throw error;
    }
    return data;
};
