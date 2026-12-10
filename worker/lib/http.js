// Request/response plumbing: JSON helpers, cookies, body parsing and the
// same-origin check that guards state-changing requests.

export const json = (data, status = 200, headers = {}) =>
    new Response(JSON.stringify(data), {
        status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Cache-Control": "no-store",
            ...headers,
        },
    });

export const error = (message, status = 400) => json({ error: message }, status);

const MAX_BODY_BYTES = 5 * 1024 * 1024;

export const readJson = async (request) => {
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_BODY_BYTES) return { tooLarge: true };
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return { tooLarge: true };
    if (!text) return { data: {} };
    try {
        return { data: JSON.parse(text) };
    } catch {
        return { invalid: true };
    }
};

export const parseCookies = (request) => {
    const header = request.headers.get("cookie") ?? "";
    const cookies = {};
    for (const part of header.split(";")) {
        const index = part.indexOf("=");
        if (index === -1) continue;
        const name = part.slice(0, index).trim();
        if (name) cookies[name] = part.slice(index + 1).trim();
    }
    return cookies;
};

export const SESSION_COOKIE = "gg_session";
export const PENDING_COOKIE = "gg_pending";

export const cookieHeader = (name, value, { maxAge, secure }) =>
    [
        `${name}=${value}`,
        "Path=/",
        "HttpOnly",
        "SameSite=Lax",
        maxAge !== undefined ? `Max-Age=${maxAge}` : null,
        secure ? "Secure" : null,
    ]
        .filter(Boolean)
        .join("; ");

export const isSecureRequest = (request) =>
    new URL(request.url).protocol === "https:";

/**
 * CSRF guard: for requests with a body, the Origin (or Referer) must match the
 * host. Combined with the SameSite=Lax session cookie this blocks cross-site
 * form posts and fetch calls.
 */
export const sameOrigin = (request) => {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    if (!origin) {
        const referer = request.headers.get("referer");
        if (!referer) return true; // same-origin fetch without Origin
        try {
            return new URL(referer).host === host;
        } catch {
            return false;
        }
    }
    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
};

export const nowIso = () => new Date().toISOString();

export const addSeconds = (seconds) =>
    new Date(Date.now() + seconds * 1000).toISOString();
