import { BrowserRouter as Router } from "react-router-dom";
import AppShell from "./components/AppShell/AppShell.jsx";
import AppRoutes from "./AppRoutes.jsx";
import AuthProvider from "./auth/AuthProvider.jsx";
import StudentListsProvider from "./components/StudentLists/StudentListsProvider.jsx";

function App() {
    return (
        <Router>
            <AuthProvider>
                <StudentListsProvider>
                    <AppShell>
                        <AppRoutes />
                    </AppShell>
                </StudentListsProvider>
            </AuthProvider>
        </Router>
    );
}

export default App;

