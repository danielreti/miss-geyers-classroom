// RFC 6238 TOTP (SHA-1, 6 digits, 30 second period) for authenticator apps.

import { fromBase32 } from "./crypto.js";

export const TOTP_PERIOD = 30;
export const TOTP_DIGITS = 6;
export const TOTP_WINDOW = 1;

export const totpCounter = (atMs) => Math.floor(atMs / 1000 / TOTP_PERIOD);

export const generateTotp = async (secretBase32, counter) => {
    const key = await crypto.subtle.importKey(
        "raw",
        fromBase32(secretBase32),
        { name: "HMAC", hash: "SHA-1" },
        false,
        ["sign"],
    );
    const message = new ArrayBuffer(8);
    const view = new DataView(message);
    view.setUint32(0, Math.floor(counter / 2 ** 32));
    view.setUint32(4, counter >>> 0);
    const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, message));
    const offset = mac[mac.length - 1] & 0x0f;
    const code =
        ((mac[offset] & 0x7f) << 24) |
        (mac[offset + 1] << 16) |
        (mac[offset + 2] << 8) |
        mac[offset + 3];
    return String(code % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
};

/**
 * Returns the matched counter for a code, or null. Callers use the counter to
 * reject replays of a code that has already been accepted.
 */
export const matchTotpCounter = async (
    secretBase32,
    code,
    atMs = Date.now(),
    window = TOTP_WINDOW,
) => {
    const normalized = String(code ?? "").replace(/\s+/g, "");
    if (!new RegExp(`^\\d{${TOTP_DIGITS}}$`).test(normalized)) return null;
    const base = totpCounter(atMs);
    for (let offset = -window; offset <= window; offset += 1) {
        const counter = base + offset;
        if ((await generateTotp(secretBase32, counter)) === normalized) {
            return counter;
        }
    }
    return null;
};

export const otpauthUrl = (secret, username, issuer = "Miss Geyer's Classroom") =>
    `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(
        username,
    )}?secret=${secret}&issuer=${encodeURIComponent(
        issuer,
    )}&algorithm=SHA1&digits=${TOTP_DIGITS}&period=${TOTP_PERIOD}`;
