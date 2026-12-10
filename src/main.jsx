import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { clearOldDeviceData } from "./sync/sync.js";
import { applyTheme, readStoredTheme } from "./theme.js";

// One-off tidy-up: devices used before the app started blank lose whatever
// documents they were holding, signed in or not.
clearOldDeviceData();

// Apply the saved theme before the first paint so the sign-in page matches.
applyTheme(readStoredTheme());

createRoot(document.getElementById("root")).render(<App />);
