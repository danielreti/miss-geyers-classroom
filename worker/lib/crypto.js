// Crypto helpers for the API: WebCrypto only, so the same code runs on
// Cloudflare Workers and under Node for tests.

const encoder = new TextEncoder();

export const randomBytes = (length) =>
    crypto.getRandomValues(new Uint8Array(length));

export const toBase64Url = (bytes) => {
    let binary = "";
    for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const sha256 = async (value) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

