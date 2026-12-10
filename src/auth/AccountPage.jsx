import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, useAuth } from "./auth-context.js";
import { clearDeviceDocuments } from "../sync/sync.js";
import "./AccountPage.css";

const memberSince = (createdAt) => {
    if (!createdAt) return null;
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
};

/** Account settings. Only reachable when signed in. */
export default function AccountPage() {
    const { user, signOut } = useAuth();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [note, setNote] = useState(null);

    if (!user) return null;
    const since = memberSince(user.createdAt);

    const signOutEverywhere = async () => {
        if (!window.confirm("Sign out of every other device?")) return;
        setBusy(true);
        setError(null);
        setNote(null);
        try {
            await apiRequest("/api/auth/sessions/revoke-all", {
                method: "POST",
            });
            setNote("Every other device is signed out.");
        } catch (caught) {
            setError(caught.message);
        } finally {
            setBusy(false);
        }
    };

    const resetDevice = () => {
        if (!window.confirm("Clear everything saved on this device?")) return;
        clearDeviceDocuments();
        window.location.assign("/");
    };

    const deleteAccount = async () => {
        if (
            !window.confirm(
                "Delete your account? Everything saved to it, including your lists and planner, is removed for good. This cannot be undone.",
            )
        ) {
            return;
        }
        setBusy(true);
        setError(null);
        try {
            await apiRequest("/api/auth/account", { method: "DELETE" });
            clearDeviceDocuments();
            await signOut();
        } catch (caught) {
            setError(caught.message);
            setBusy(false);
        }
    };

    return (
        <main className="account-page">
            <section className="account-card">
                <h2>Your account</h2>
                <dl className="account-facts">
                    <div>
                        <dt>Username</dt>
                        <dd>{user.username}</dd>
                    </div>
                    <div>
                        <dt>Email</dt>
                        <dd>{user.email ?? "—"}</dd>
                    </div>
                    {since && (
                        <div>
                            <dt>Member since</dt>
                            <dd>{since}</dd>
                        </div>
                    )}
                </dl>
                <p className="account-hint">
                    Sign-in codes are emailed to your address. There is no
                    password to remember or change.
                </p>
                {error && (
                    <p className="account-error" role="alert">
                        {error}
                    </p>
                )}
                {note && <p className="account-note">{note}</p>}
                <div className="account-actions">
                    <button
                        type="button"
                        className="account-btn primary"
                        onClick={signOut}
                        disabled={busy}
                    >
                        Sign out
                    </button>
                </div>
            </section>

            <section className="account-card">
                <h2>Ideas &amp; Bugs</h2>
                <p className="account-hint">
                    Suggestions and bug reports live on the board, where your
                    username (<strong>{user.username}</strong>) appears next to
                    what you post. Your email is never shown to anyone.
                </p>
                <div className="account-actions">
                    <Link className="account-btn" to="/feedback">
                        Open the board
                    </Link>
                </div>
            </section>

            <section className="account-card">
                <h2>This device</h2>
                <p className="account-hint">
                    Your work is saved to your account and kept on this device
                    so it opens instantly. Clearing it here signs nothing out —
                    the account&rsquo;s copy comes back next time it loads.
                </p>
                <div className="account-actions">
                    <button
                        type="button"
                        className="account-btn"
                        onClick={signOutEverywhere}
                        disabled={busy}
                    >
                        Sign out everywhere else
                    </button>
                    <button
                        type="button"
                        className="account-btn"
                        onClick={resetDevice}
                        disabled={busy}
                    >
                        Clear this device
                    </button>
                </div>
            </section>

            {!user.isAdmin && (
                <section className="account-card danger">
                    <h2>Delete account</h2>
                    <p className="account-hint">
                        Removes your account, your saved work and your posts on
                        the board. This cannot be undone.
                    </p>
                    <div className="account-actions">
                        <button
                            type="button"
                            className="account-btn danger"
                            onClick={deleteAccount}
                            disabled={busy}
                        >
                            Delete my account
                        </button>
                    </div>
                </section>
            )}
        </main>
    );
}
