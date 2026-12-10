// Node checks for the sign-in code helpers: node worker/lib/otp.test.js

import assert from "node:assert/strict";
import {
    CODE_LENGTH,
    MAX_ATTEMPTS,
    codeExpired,
    codeFromBytes,
    emailProblem,
    normalizeEmail,
    resendBlocked,
    tooManyAttempts,
    tooManyToday,
    usernameProblem,
} from "./otp.js";

let checks = 0;
const check = (label, fn) => {
    fn();
    checks += 1;
    console.log(`ok - ${label}`);
};

check("emails are trimmed and lower-cased", () => {
    assert.equal(
        normalizeEmail("  Miss.Geyer@School.Example "),
        "miss.geyer@school.example",
    );
});

check("email validation", () => {
    assert.ok(emailProblem(""));
    assert.ok(emailProblem("not-an-email"));
    assert.ok(emailProblem("a@b"));
    assert.ok(emailProblem("two@@example.com"));
    assert.equal(emailProblem("miss.geyer@school.example"), null);
});

check("username validation", () => {
    assert.ok(usernameProblem("ab"));
    assert.ok(usernameProblem("has space"));
    assert.ok(usernameProblem("Ünicode"));
    assert.ok(usernameProblem("a".repeat(21)));
    assert.equal(usernameProblem("miss-geyer"), null);
    assert.equal(usernameProblem("m.g_2"), null);
});

check("codes are six digits and spread evenly", () => {
    const firstDigits = new Map();
    for (let i = 0; i < 20000; i += 1) {
        const bytes = new Uint8Array(12);
        for (let b = 0; b < 12; b += 1) bytes[b] = Math.floor(Math.random() * 256);
        const code = codeFromBytes(bytes);
        assert.notEqual(code, null);
        assert.match(code, /^\d{6}$/);
        assert.equal(code.length, CODE_LENGTH);
        firstDigits.set(code[0], (firstDigits.get(code[0]) ?? 0) + 1);
    }
    assert.equal(firstDigits.size, 10);
    for (const count of firstDigits.values()) {
        assert.ok(count > 1500 && count < 2500, `uneven spread: ${count}`);
    }
});

check("rejected chunks fall through to the next four bytes", () => {
    assert.equal(codeFromBytes(new Uint8Array([255, 255, 255, 255, 0, 0, 0, 7])), "000007");
    assert.equal(codeFromBytes(new Uint8Array(4)), "000000");
});

check("resend window", () => {
    const now = Date.parse("2026-01-01T12:00:00.000Z");
    assert.equal(resendBlocked(null, now), false);
    assert.equal(resendBlocked("2026-01-01T11:59:30.000Z", now), true);
    assert.equal(resendBlocked("2026-01-01T11:58:00.000Z", now), false);
});

check("expiry", () => {
    const now = Date.parse("2026-01-01T12:00:00.000Z");
    assert.equal(codeExpired(null, now), true);
    assert.equal(codeExpired("2026-01-01T11:59:59.000Z", now), true);
    assert.equal(codeExpired("2026-01-01T12:00:01.000Z", now), false);
});

check("attempt and daily limits", () => {
    assert.equal(tooManyAttempts(MAX_ATTEMPTS - 1), false);
    assert.equal(tooManyAttempts(MAX_ATTEMPTS), true);
    assert.equal(tooManyToday(9), false);
    assert.equal(tooManyToday(10), true);
});

console.log(`\n${checks} checks passed`);
