// Sign-in codes: pure helpers for the emailed one-time codes. Kept free of
// Cloudflare specifics so they can be exercised with Node.

export const CODE_LENGTH = 6;
export const CODE_TTL_MINUTES = 10;
export const MAX_ATTEMPTS = 5;
export const RESEND_DELAY_SECONDS = 60;
export const DAILY_LIMIT = 10;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,20}$/;

export const normalizeEmail = (value) =>
    String(value ?? "")
        .trim()
        .toLowerCase();

export const emailProblem = (value) => {
    const email = normalizeEmail(value);
    if (!email) return "Enter your email address.";
    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
        return "That does not look like an email address.";
    }
    return null;
};

export const usernameProblem = (value) => {
    const username = String(value ?? "")
        .trim()
        .toLowerCase();
    if (!USERNAME_PATTERN.test(username)) {
        return "Usernames are 3-20 characters using letters, numbers, dot, dash or underscore.";
    }
    return null;
};

/**
 * A six-digit code from random bytes. Values above the largest multiple of a
 * million that fits in 32 bits are skipped, so every code is equally likely.
 */
export const codeFromBytes = (bytes) => {
    for (let i = 0; i + 3 < bytes.length; i += 4) {
        const value =
            ((bytes[i] << 24) |
                (bytes[i + 1] << 16) |
                (bytes[i + 2] << 8) |
                bytes[i + 3]) >>>
            0;
        if (value < 4294000000) {
            return String(value % 1000000).padStart(CODE_LENGTH, "0");
        }
    }
    return null;
};

export const resendBlocked = (lastCreatedAt, now = Date.now()) =>
    Boolean(lastCreatedAt) &&
    now - Date.parse(lastCreatedAt) < RESEND_DELAY_SECONDS * 1000;

export const codeExpired = (expiresAt, now = Date.now()) =>
    !expiresAt || Date.parse(expiresAt) < now;

export const tooManyAttempts = (attempts) => (attempts ?? 0) >= MAX_ATTEMPTS;

export const tooManyToday = (sent) => (sent ?? 0) >= DAILY_LIMIT;
