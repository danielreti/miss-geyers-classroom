import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import "./AppShell.css";
import "./legacy-layout.css";
import ToolIcon from "./ToolIcon.jsx";
import { TOOL_GROUPS, HOME_PATH, toolForPath } from "./tools.js";
import { useAuth } from "../../auth/auth-context.js";

const THEME_KEY = "gg-theme";
const SIDEBAR_KEY = "gg-sidebar-collapsed";

function readStoredTheme() {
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

export default function AppShell({ children }) {
    const location = useLocation();
    const [theme, setTheme] = useState(readStoredTheme);
    const [collapsed, setCollapsed] = useState(() => {
        try {
            return localStorage.getItem(SIDEBAR_KEY) === "true";
        } catch {
            return false;
        }
    });
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [accountOpen, setAccountOpen] = useState(false);
    const accountRef = useRef(null);
    const { user, signOut } = useAuth();

    useEffect(() => {
        if (!accountOpen) return undefined;
        const onPointerDown = (event) => {
            if (accountRef.current?.contains(event.target)) return;
            setAccountOpen(false);
        };
        window.addEventListener("pointerdown", onPointerDown);
        return () => window.removeEventListener("pointerdown", onPointerDown);
    }, [accountOpen]);

    useEffect(() => {
        const root = document.documentElement;
        root.dataset.theme = theme;
        // Pages built with light-dark() read color-scheme, so keep it in sync
        // with the chosen theme instead of the OS preference.
        root.style.colorScheme = theme;
        try {
            localStorage.setItem(THEME_KEY, theme);
        } catch {
            // ignore storage failures
        }
    }, [theme]);

    useEffect(() => {
        try {
            localStorage.setItem(SIDEBAR_KEY, String(collapsed));
        } catch {
            // ignore storage failures
        }
    }, [collapsed]);

    useEffect(() => {
        setDrawerOpen(false);
        setAccountOpen(false);
    }, [location.pathname]);

    const activeTool = toolForPath(location.pathname);

    return (
        <div
            className={`app-shell${collapsed ? " sidebar-collapsed" : ""}${
                drawerOpen ? " drawer-open" : ""
            }`}
        >
            <aside className="app-sidebar">
                <div className="app-sidebar-head">
                    <Link to={HOME_PATH} className="app-brand">
                        <span className="app-brand-mark">MG</span>
                        <span className="app-brand-text">
                            Miss Geyer&rsquo;s
                            <small>Classroom</small>
                        </span>
                    </Link>
                    <button
                        type="button"
                        className="app-icon-btn app-drawer-close"
                        onClick={() => setDrawerOpen(false)}
                        aria-label="Close navigation"
                    >
                        <ToolIcon name="close" />
                    </button>
                </div>

                <nav className="app-nav" aria-label="Tools">
                    <Link
                        to={HOME_PATH}
                        className={`app-nav-item${
                            location.pathname === HOME_PATH ? " active" : ""
                        }`}
                        title="Home"
                    >
                        <ToolIcon name="home" />
                        <span className="app-nav-label">Home</span>
                    </Link>
                    {TOOL_GROUPS.map((group) => (
                        <Fragment key={group.id}>
                            <p className="app-nav-heading">{group.label}</p>
                            {group.tools.map((tool) => (
                                <Link
                                    key={tool.path}
                                    to={tool.path}
                                    className={`app-nav-item${
                                        location.pathname === tool.path
                                            ? " active"
                                            : ""
                                    }`}
                                    title={tool.label}
                                >
                                    <ToolIcon name={tool.icon} />
                                    <span className="app-nav-label">
                                        {tool.label}
                                    </span>
                                </Link>
                            ))}
                        </Fragment>
                    ))}
                </nav>

                <div className="app-sidebar-foot">
                    <button
                        type="button"
                        className="app-nav-item app-collapse-btn"
                        onClick={() => setCollapsed((value) => !value)}
                        aria-label={
                            collapsed ? "Expand sidebar" : "Collapse sidebar"
                        }
                        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    >
                        <ToolIcon name="chevron" />
                        <span className="app-nav-label">Collapse</span>
                    </button>
                </div>
            </aside>

            <div
                className="app-scrim"
                onClick={() => setDrawerOpen(false)}
                aria-hidden="true"
            />

            <div className="app-main">
                <header className="app-header">
                    <button
                        type="button"
                        className="app-icon-btn app-drawer-open"
                        onClick={() => setDrawerOpen(true)}
                        aria-label="Open navigation"
                    >
                        <ToolIcon name="menu" />
                    </button>
                    <h1 className="app-header-title">
                        {activeTool ? activeTool.label : "Home"}
                    </h1>
                    <div className="app-account" ref={accountRef}>
                        <button
                            type="button"
                            className="app-icon-btn"
                            onClick={() =>
                                setAccountOpen((value) => !value)
                            }
                            aria-expanded={accountOpen}
                            aria-label="Account"
                            title={
                                user
                                    ? `Signed in as ${user.username}`
                                    : "Sign in to sync"
                            }
                        >
                            {user ? (
                                <span className="app-account-initial">
                                    {user.username.slice(0, 1).toUpperCase()}
                                </span>
                            ) : (
                                <ToolIcon name="picker" />
                            )}
                        </button>
                        {accountOpen && (
                            <div className="app-account-menu">
                                {user ? (
                                    <>
                                        <p className="app-account-name">
                                            Signed in as{" "}
                                            <strong>{user.username}</strong>
                                        </p>
                                        <Link
                                            to="/account"
                                            className="app-account-item"
                                            onClick={() =>
                                                setAccountOpen(false)
                                            }
                                        >
                                            Account settings
                                        </Link>
                                        <button
                                            type="button"
                                            className="app-account-item"
                                            onClick={() => {
                                                setAccountOpen(false);
                                                signOut();
                                            }}
                                        >
                                            Sign out
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <p className="app-account-name">
                                            Not signed in — data stays on this
                                            device.
                                        </p>
                                        <Link
                                            to="/account"
                                            className="app-account-item"
                                            onClick={() =>
                                                setAccountOpen(false)
                                            }
                                        >
                                            Sign in or create an account
                                        </Link>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        className="app-icon-btn"
                        onClick={() =>
                            setTheme((value) =>
                                value === "dark" ? "light" : "dark",
                            )
                        }
                        aria-label={`Switch to ${
                            theme === "dark" ? "light" : "dark"
                        } theme`}
                        title={`Switch to ${
                            theme === "dark" ? "light" : "dark"
                        } theme`}
                    >
                        <ToolIcon name={theme === "dark" ? "sun" : "moon"} />
                    </button>
                </header>

                <div className="app-content">{children}</div>
            </div>
        </div>
    );
}
