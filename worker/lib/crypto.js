// Crypto helpers for the classroom API: WebCrypto only, so the same code runs
// on Cloudflare Workers and under Node for tests.

const encoder = new TextEncoder();

// Cloudflare's runtime rejects PBKDF2 above 100,000 iterations
// ("NotSupportedError: iteration counts above 100000 are not supported"),
// so 100,000 is the strongest setting that works in production. Local dev
// does not enforce the cap, so keep this at the maximum to stay in parity.
// The count is stored per user, so it can be raised if the cap ever lifts.
export const PBKDF2_ITERATIONS = 100000;

export const randomBytes = (length) => crypto.getRandomValues(new Uint8Array(length));

export const toBase64Url = (bytes) => {
    let binary = "";
    for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const fromBase64Url = (value) => {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
};

export const sha256 = async (value) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

/** Constant-time byte comparison. */
export const timingSafeEqual = (a, b) => {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
    return diff === 0;
};

const derive = async (password, salt, iterations) => {
    const key = await crypto.subtle.importKey(
        "raw",
        encoder.encode(password),
        "PBKDF2",
        false,
        ["deriveBits"],
    );
    const bits = await crypto.subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations },
        key,
        256,
    );
    return new Uint8Array(bits);
};

/** Returns { hash, salt, iterations } strings, all base64url. */
export const hashPassword = async (password, iterations = PBKDF2_ITERATIONS) => {
    const salt = randomBytes(16);
    const hash = await derive(password, salt, iterations);
    return {
        hash: toBase64Url(hash),
        salt: toBase64Url(salt),
        iterations,
    };
};

export const verifyPassword = async (password, stored) => {
    const hash = await derive(
        password,
        fromBase64Url(stored.salt),
        stored.iterations,
    );
    return timingSafeEqual(hash, fromBase64Url(stored.hash));
};

// RFC 4648 base32 (no padding), used for TOTP secrets.
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const toBase32 = (bytes) => {
    let bits = 0;
    let value = 0;
    let output = "";
    for (const byte of new Uint8Array(bytes)) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    return output;
};

export const fromBase32 = (value) => {
    let bits = 0;
    let buffer = 0;
    const output = [];
    const clean = String(value)
        .toUpperCase()
        .replace(/[^A-Z2-7]/g, "");
    for (const character of clean) {
        buffer = (buffer << 5) | BASE32_ALPHABET.indexOf(character);
        bits += 5;
        if (bits >= 8) {
            output.push((buffer >>> (bits - 8)) & 255);
            bits -= 8;
        }
    }
    return new Uint8Array(output);
};
