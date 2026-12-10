import { useState } from "react";
import { useAuth } from "./auth-context.js";
import { CODE_LENGTH, emailProblem, usernameProblem } from "../../worker/lib/otp.js";
import "./LoginPage.css";

/** The only screen reachable without an account. */
export default function LoginPage() {
    const { requestCode, verifyCode } = useAuth();
    const [mode, setMode] = useState("signin");
    const [stage, setStage] = useState("email");
    const [email, setEmail] = useState("");
    const [username, setUsername] = useState("");
    const [code, setCode] = useState("");
    const [newAccount, setNewAccount] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const switching = mode === "create";

    const switchMode = (next) => {
        setMode(next);
        setStage("email");
        setCode("");
        setError("");
        setNotice("");
    };

    const askForCode = async (event) => {
        event.preventDefault();
        const problem =
            emailProblem(email) ??
            (switching ? usernameProblem(username) : null);
        if (problem) {
            setError(problem);
            return;
        }
        setBusy(true);
        setError("");
        try {
            const data = await requestCode(email, switching ? username : "");
            setNewAccount(Boolean(data.newAccount));
            setStage("code");
            setCode("");
            setNotice(
                data.newAccount
                    ? `We've emailed a code to ${email}. Enter it to finish creating your account.`
                    : `We've emailed a ${CODE_LENGTH}-digit code to ${email}.`,
            );
        } catch (caught) {
            setError(caught.message);
            // A brand-new address: move to the create tab, keeping the email.
            if (caught.status === 404 && !switching) setMode("create");
        } finally {
            setBusy(false);
        }
    };

    const checkCode = (value) => {
        setBusy(true);
        setError("");
        verifyCode(email, value, switching ? username : "").catch((caught) => {
            setError(caught.message);
            setBusy(false);
        });
    };

    const submitCode = (event) => {
        event.preventDefault();
        if (busy) return;
        checkCode(code.trim());
    };

    const onCodeChange = (event) => {
        const next = event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH);
        setCode(next);
        // Codes are six digits: once it is complete, just try it.
        if (next.length === CODE_LENGTH) checkCode(next);
    };

    return (
        <main className="login-page">
            <div className="login-card">
                <div className="login-brand">
                    <span className="login-mark" aria-hidden="true">
                        TS
                    </span>
                    TeachSuite
                </div>

                {stage === "email" && (
                    <>
                        <h1 className="login-title">
                            {switching ? "Create your account" : "Welcome back"}
                        </h1>
                        <p className="login-subtitle">
                            {switching
                                ? "Pick a username, enter your email, and we'll send you a code to confirm it's you."
                                : "Enter your email and we'll send you a sign-in code. No password to remember."}
                        </p>

                        <div className="login-tabs" role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={!switching}
                                className={`login-tab${switching ? "" : " is-active"}`}
                                onClick={() => switchMode("signin")}
                            >
                                Sign in
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={switching}
                                className={`login-tab${switching ? " is-active" : ""}`}
                                onClick={() => switchMode("create")}
                            >
                                Create account
                            </button>
                        </div>

                        <form className="login-form" onSubmit={askForCode}>
                            {switching && (
                                <label className="login-field">
                                    <span className="login-label">Username</span>
                                    <input
                                        className="login-input"
                                        value={username}
                                        onChange={(event) =>
                                            setUsername(event.target.value)
                                        }
                                        autoComplete="username"
                                        placeholder="e.g. miss-geyer"
                                    />
                                    <span className="login-hint">
                                        Your username only appears on the Ideas
                                        &amp; Bugs board.
                                    </span>
                                </label>
                            )}
                            <label className="login-field">
                                <span className="login-label">
                                    Email address
                                </span>
                                <input
                                    className="login-input"
                                    type="email"
                                    value={email}
                                    onChange={(event) =>
                                        setEmail(event.target.value)
                                    }
                                    autoComplete="email"
                                    autoFocus
                                    placeholder="you@school.example"
                                />
                            </label>
                            {error && (
                                <p className="login-message login-message--error">
                                    {error}
                                </p>
                            )}
                            <button
                                type="submit"
                                className="login-submit"
                                disabled={busy}
                            >
                                {busy
                                    ? "Sending…"
                                    : switching
                                      ? "Create my account"
                                      : "Email me a sign-in code"}
                            </button>
                        </form>
                    </>
                )}

                {stage === "code" && (
                    <>
                        <h1 className="login-title">Check your email</h1>
                        <p className="login-subtitle">
                            {notice || `We've emailed a code to ${email}.`}
                        </p>

                        <form className="login-form" onSubmit={submitCode}>
                            <label className="login-field">
                                <span className="login-label">
                                    {CODE_LENGTH}-digit code
                                </span>
                                <input
                                    className="login-input login-input--code"
                                    value={code}
                                    onChange={onCodeChange}
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    autoFocus
                                    placeholder="000000"
                                />
                            </label>
                            {error && (
                                <p className="login-message login-message--error">
                                    {error}
                                </p>
                            )}
                            <button
                                type="submit"
                                className="login-submit"
                                disabled={busy}
                            >
                                {busy
                                    ? "Checking…"
                                    : newAccount
                                      ? "Create my account"
                                      : "Sign in"}
                            </button>
                            <button
                                type="button"
                                className="login-link"
                                onClick={askForCode}
                                disabled={busy}
                            >
                                Email me a new code
                            </button>
                            <button
                                type="button"
                                className="login-link"
                                onClick={() => {
                                    setStage("email");
                                    setCode("");
                                    setError("");
                                    setNotice("");
                                }}
                            >
                                Use a different email
                            </button>
                        </form>
                    </>
                )}

                <p className="login-footnote">
                    <strong>Free to use</strong> — no ads, no tracking and no
                    unsolicited emails. The only personal detail we ask for is
                    your email address, and the only things we keep are that
                    address and the work you save to your account.
                </p>
            </div>
        </main>
    );
}
