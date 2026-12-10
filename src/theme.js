// The chosen theme lives outside AppShell so the sign-in page can honour it too.

export const THEME_KEY = "gg-theme";

export function readStoredTheme() {
    try {
        const stored = localStorage.getItem(THEME_KEY);
        if (stored === "light" || stored === "dark") return stored;
    } catch {
        // storage unavailable — fall through to the system preference
    }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}

export function applyTheme(theme) {
    const root = document.documentElement;
    root.dataset.theme = theme;
    // Pages built with light-dark() read color-scheme, so keep it in sync with
    // the chosen theme instead of the OS preference.
    root.style.colorScheme = theme;
}

export function rememberTheme(theme) {
    try {
        localStorage.setItem(THEME_KEY, theme);
    } catch {
        // ignore storage failures
    }
}
