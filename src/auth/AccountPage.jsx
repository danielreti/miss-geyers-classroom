import { useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { apiRequest, useAuth } from "./auth-context.js";
import "./AccountPage.css";

export default function AccountPage() {
    const { user, ready } = useAuth();
    if (!ready) {
        return (
            <main className="account-page">
                <p className="account-loading">Loading…</p>
            </main>
        );
    }
    return (
        <main className="account-page">
            {user ? <AccountSettings /> : <SignInPanel />}
        </main>
    );
}

function SignInPanel() {
    const { signIn, signUp, submitTotp } = useAuth();
    const [mode, setMode] = useState("signin");
    const [totpStep, setTotpStep] = useState(false);
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    const submitCredentials = async (event) => {
        event.preventDefault();
        setError(null);
        if (mode === "signup" && password !== confirm) {
            setError("The passwords don't match.");
            return;
        }
        setBusy(true);
        try {
            if (mode === "signin") {
                const result = await signIn(username.trim(), password);
                if (result.totpRequired) setTotpStep(true);
                else setPassword("");
            } else {
                await signUp(username.trim(), password);
            }
        } catch (caught) {
            setError(caught.message);
        } finally {
            setBusy(false);
        }
    };

    const submitCode = async (event) => {
        event.preventDefault();
        setError(null);
        setBusy(true);
        try {
            await submitTotp(code.trim());
            setTotpStep(false);
            setCode("");
            setPassword("");
        } catch (caught) {
            setError(caught.message);
        } finally {
            setBusy(false);
        }
    };

    if (totpStep) {
        return (
            <section className="account-card">
                <h2>Two-factor check</h2>
                <p className="account-hint">
                    Enter the 6-digit code from your authenticator app, or one
                    of your recovery codes.
                </p>
                <form onSubmit={submitCode}>
                    <label>
                        Code
                        <input
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="123456"
                            autoFocus
                            required
                        />
                    </label>
                    {error && (
                        <p className="account-error" role="alert">
                            {error}
                        </p>
                    )}
                    <div className="account-actions">
                        <button
                            type="button"
                            className="account-btn"
                            onClick={() => {
                                setTotpStep(false);
                                setError(null);
                            }}
                        >
                            Back
                        </button>
                        <button
                            type="submit"
                            className="account-btn primary"
                            disabled={busy}
                        >
                            {busy ? "Checking…" : "Verify"}
                        </button>
                    </div>
                </form>
            </section>
        );
    }

    return (
        <section className="account-card">
            <h2>{mode === "signin" ? "Sign in" : "Create your account"}</h2>
            <div className="account-tabs" role="tablist">
                <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signin"}
                    className={mode === "signin" ? "active" : ""}
                    onClick={() => {
                        setMode("signin");
                        setError(null);
                    }}
                >
                    Sign in
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signup"}
                    className={mode === "signup" ? "active" : ""}
                    onClick={() => {
                        setMode("signup");
                        setError(null);
                    }}
                >
                    Create account
                </button>
            </div>
            <form onSubmit={submitCredentials}>
                <label>
                    Username
                    <input
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck="false"
                        required
                    />
                </label>
                <label>
                    Password
                    <input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete={
                            mode === "signin"
                                ? "current-password"
                                : "new-password"
                        }
                        required
                    />
                </label>
                {mode === "signup" && (
                    <label>
                        Confirm password
                        <input
                            type="password"
                            value={confirm}
                            onChange={(event) => setConfirm(event.target.value)}
                            autoComplete="new-password"
                            required
                        />
                    </label>
                )}
                {error && (
                    <p className="account-error" role="alert">
                        {error}
                    </p>
                )}
                <div className="account-actions">
                    <button
                        type="submit"
                        className="account-btn primary"
                        disabled={busy}
                    >
                        {busy
                            ? "Please wait…"
                            : mode === "signin"
                              ? "Sign in"
                              : "Create account"}
                    </button>
                </div>
            </form>
            <p className="account-hint">
                Signing in syncs your canvases, planner and game progress
                across devices. Everything still works without an account — it
                just stays on this device.
            </p>
        </section>
    );
}

function AccountSettings() {
    const { user, signOut } = useAuth();
    const [notice, setNotice] = useState(null);
    const [error, setError] = useState(null);

    return (
        <>
            <section className="account-card">
                <div className="account-head">
                    <h2>Signed in as {user.username}</h2>
                    <button
                        type="button"
                        className="account-btn"
                        onClick={signOut}
                    >
                        Sign out
                    </button>
                </div>
                <p className="account-hint">
                    Member since{" "}
                    {new Date(user.createdAt).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                    })}
                    . Your canvases, planner and game progress sync to this
                    account.
                </p>
                {notice && (
                    <p className="account-notice" role="status">
                        {notice}
                    </p>
                )}
                {error && (
                    <p className="account-error" role="alert">
                        {error}
                    </p>
                )}
            </section>

            <TwoFactorSection onNotice={setNotice} onError={setError} />
            <PasswordSection onNotice={setNotice} onError={setError} />
            <HelpSection />
            <DangerSection onNotice={setNotice} onError={setError} />
        </>
    );
}

function HelpSection() {
    return (
        <section className="account-card">
            <h3>Help &amp; feedback</h3>
            <p className="account-hint">
                Found a bug, want a new tool, or have an idea? Post it on the
                Ideas &amp; Bugs board and vote on what matters most.
            </p>
            <div className="account-actions">
                <Link className="account-btn" to="/feedback">
                    Ideas &amp; Bugs
                </Link>
                <Link className="account-btn" to="/changelog">
                    What&rsquo;s new
                </Link>
            </div>
        </section>
    );
}

function RecoveryCodes({ codes, onDone }) {
    return (
        <div className="account-recovery">
            <p>
                <strong>Save these recovery codes now.</strong> Each one signs
                you in once if you lose your authenticator. They won&rsquo;t be
                shown again.
            </p>
            <ul>
                {codes.map((code) => (
                    <li key={code}>{code}</li>
                ))}
            </ul>
            <button type="button" className="account-btn" onClick={onDone}>
                I&rsquo;ve saved them
            </button>
        </div>
    );
}

function TwoFactorSection({ onNotice, onError }) {
    const { user, refresh } = useAuth();
    const [setup, setSetup] = useState(null);
    const [code, setCode] = useState("");
    const [password, setPassword] = useState("");
    const [recoveryCodes, setRecoveryCodes] = useState(null);
    const [busy, setBusy] = useState(false);

    const run = async (task) => {
        onError(null);
        setBusy(true);
        try {
            await task();
        } catch (caught) {
            onError(caught.message);
        } finally {
            setBusy(false);
        }
    };

    const beginSetup = () =>
        run(async () => {
            onNotice(null);
            const data = await apiRequest("/api/auth/totp/setup", {
                method: "POST",
            });
            let qr = null;
            try {
                qr = await QRCode.toDataURL(data.otpauthUrl, {
                    width: 190,
                    margin: 1,
                });
            } catch {
                qr = null;
            }
            setSetup({ secret: data.secret, qr });
        });

    const enable = (event) => {
        event.preventDefault();
        run(async () => {
            const data = await apiRequest("/api/auth/totp/enable", {
                method: "POST",
                body: JSON.stringify({ code: code.trim() }),
            });
            setRecoveryCodes(data.recoveryCodes);
            setSetup(null);
            setCode("");
            onNotice("Two-factor authentication is on.");
            await refresh();
        });
    };

    const disable = () =>
        run(async () => {
            await apiRequest("/api/auth/totp/disable", {
                method: "POST",
                body: JSON.stringify({ password }),
            });
            setPassword("");
            onNotice("Two-factor authentication is off.");
            await refresh();
        });

    const regenerate = (event) => {
        event.preventDefault();
        run(async () => {
            const data = await apiRequest("/api/auth/recovery/regenerate", {
                method: "POST",
                body: JSON.stringify({ password }),
            });
            setPassword("");
            setRecoveryCodes(data.recoveryCodes);
        });
    };

    return (
        <section className="account-card">
            <h3>Two-factor authentication</h3>
            {recoveryCodes && (
                <RecoveryCodes
                    codes={recoveryCodes}
                    onDone={() => setRecoveryCodes(null)}
                />
            )}
            {user.totpEnabled ? (
                <>
                    <p className="account-hint">
                        Status: <strong>On</strong> — you&rsquo;ll be asked for
                        a code from your authenticator app when signing in.
                    </p>
                    <form onSubmit={regenerate}>
                        <label>
                            Password
                            <input
                                type="password"
                                value={password}
                                onChange={(event) =>
                                    setPassword(event.target.value)
                                }
                                autoComplete="current-password"
                                required
                            />
                        </label>
                        <div className="account-actions">
                            <button
                                type="submit"
                                className="account-btn"
                                disabled={busy}
                            >
                                New recovery codes
                            </button>
                            <button
                                type="button"
                                className="account-btn danger"
                                disabled={busy || !password}
                                onClick={disable}
                            >
                                Turn off two-factor
                            </button>
                        </div>
                    </form>
                </>
            ) : setup ? (
                <form onSubmit={enable}>
                    <p className="account-hint">
                        Scan this with an authenticator app, then enter the code
                        it shows to finish.
                    </p>
                    <div className="account-qr">
                        {setup.qr ? (
                            <img
                                src={setup.qr}
                                alt="Two-factor setup QR code"
                                width="190"
                                height="190"
                            />
                        ) : (
                            <p className="account-hint">
                                Couldn&rsquo;t draw the QR code — add this
                                secret to your app manually:
                            </p>
                        )}
                        <code>{setup.secret}</code>
                    </div>
                    <label>
                        Code from the app
                        <input
                            value={code}
                            onChange={(event) => setCode(event.target.value)}
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            placeholder="123456"
                            required
                        />
                    </label>
                    <div className="account-actions">
                        <button
                            type="button"
                            className="account-btn"
                            onClick={() => {
                                setSetup(null);
                                setCode("");
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="account-btn primary"
                            disabled={busy}
                        >
                            {busy ? "Checking…" : "Turn on two-factor"}
                        </button>
                    </div>
                </form>
            ) : (
                <>
                    <p className="account-hint">
                        Optional extra security: require a code from an
                        authenticator app when signing in.
                    </p>
                    <div className="account-actions">
                        <button
                            type="button"
                            className="account-btn primary"
                            onClick={beginSetup}
                            disabled={busy}
                        >
                            {busy ? "Starting…" : "Set up two-factor"}
                        </button>
                    </div>
                </>
            )}
        </section>
    );
}

function PasswordSection({ onNotice, onError }) {
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [confirm, setConfirm] = useState("");
    const [busy, setBusy] = useState(false);

    const submit = async (event) => {
        event.preventDefault();
        onError(null);
        if (next !== confirm) {
            onError("The new passwords don't match.");
            return;
        }
        setBusy(true);
        try {
            await apiRequest("/api/auth/password", {
                method: "POST",
                body: JSON.stringify({
                    currentPassword: current,
                    newPassword: next,
                }),
            });
            setCurrent("");
            setNext("");
            setConfirm("");
            onNotice("Password changed. Other devices were signed out.");
        } catch (caught) {
            onError(caught.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className="account-card">
            <h3>Change password</h3>
            <form onSubmit={submit}>
                <label>
                    Current password
                    <input
                        type="password"
                        value={current}
                        onChange={(event) => setCurrent(event.target.value)}
                        autoComplete="current-password"
                        required
                    />
                </label>
                <label>
                    New password
                    <input
                        type="password"
                        value={next}
                        onChange={(event) => setNext(event.target.value)}
                        autoComplete="new-password"
                        required
                    />
                </label>
                <label>
                    Confirm new password
                    <input
                        type="password"
                        value={confirm}
                        onChange={(event) => setConfirm(event.target.value)}
                        autoComplete="new-password"
                        required
                    />
                </label>
                <div className="account-actions">
                    <button
                        type="submit"
                        className="account-btn primary"
                        disabled={busy}
                    >
                        {busy ? "Saving…" : "Change password"}
                    </button>
                </div>
            </form>
        </section>
    );
}

function DangerSection({ onError }) {
    const { signOut } = useAuth();
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);

    const run = async (task) => {
        onError(null);
        setBusy(true);
        try {
            await task();
        } catch (caught) {
            onError(caught.message);
        } finally {
            setBusy(false);
        }
    };

    const revokeAll = () => {
        if (!window.confirm("Sign out of every device, including this one?")) {
            return;
        }
        run(async () => {
            await apiRequest("/api/auth/sessions/revoke-all", {
                method: "POST",
                body: JSON.stringify({ password }),
            });
            await signOut();
        });
    };

    const remove = () => {
        if (
            !window.confirm(
                "Delete this account and everything saved to it? This cannot be undone.",
            )
        ) {
            return;
        }
        run(async () => {
            await apiRequest("/api/auth/account", {
                method: "DELETE",
                body: JSON.stringify({ password }),
            });
            await signOut();
        });
    };

    return (
        <section className="account-card">
            <h3>Danger zone</h3>
            <label>
                Password
                <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                />
            </label>
            <div className="account-actions">
                <button
                    type="button"
                    className="account-btn"
                    disabled={busy || !password}
                    onClick={revokeAll}
                >
                    Sign out everywhere
                </button>
                <button
                    type="button"
                    className="account-btn danger"
                    disabled={busy || !password}
                    onClick={remove}
                >
                    Delete account
                </button>
            </div>
        </section>
    );
}
