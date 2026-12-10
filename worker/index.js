// The TeachSuite Worker: serves the built SPA and the /api/* JSON API.

import { error, json, sameOrigin } from "./lib/http.js";
import { handleAuth } from "./routes/auth.js";
import { handleDocuments } from "./routes/documents.js";
import { handleFeedback } from "./routes/feedback.js";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (!url.pathname.startsWith("/api/")) {
            return env.ASSETS.fetch(request);
        }
        if (url.pathname === "/api/health") {
            return json({ ok: true });
        }
        if (MUTATING.has(request.method) && !sameOrigin(request)) {
            return error("Cross-site request blocked.", 403);
        }
        try {
            // Await inside the try so failures in async handlers are caught
            // here instead of escaping as an unhandled rejection (error 1101).
            const response =
                (await handleAuth(request, env, url)) ??
                (await handleDocuments(request, env, url)) ??
                (await handleFeedback(request, env, url));
            return response ?? json({ error: "Not found." }, 404);
        } catch (caught) {
            console.error("API error:", caught);
            return json({ error: "Something went wrong." }, 500);
        }
    },
};
