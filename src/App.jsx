import { BrowserRouter as Router } from "react-router-dom";
import AppShell from "./components/AppShell/AppShell.jsx";
import AppRoutes from "./AppRoutes.jsx";
import AuthProvider from "./auth/AuthProvider.jsx";
import LoginPage from "./auth/LoginPage.jsx";
import StudentListsProvider from "./components/StudentLists/StudentListsProvider.jsx";
import { useAuth } from "./auth/auth-context.js";
import "./auth/LoginPage.css";

/** Nothing but the sign-in page is reachable without an account. */
function Gate() {
    const { user, ready } = useAuth();
    if (!ready) {
        return (
            <main className="login-page">
                <p className="login-loading">Loading…</p>
            </main>
        );
    }
    if (!user) return <LoginPage />;
    return (
        <StudentListsProvider>
            <AppShell>
                <AppRoutes />
            </AppShell>
        </StudentListsProvider>
    );
}

function App() {
    return (
        <Router>
            <AuthProvider>
                <Gate />
            </AuthProvider>
        </Router>
    );
}

export default App;

