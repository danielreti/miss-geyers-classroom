// Sends the sign-in code by email. With no RESEND_API_KEY (local development,
// or before the secret is set) the code is written to the worker log instead -
// `wrangler dev` prints it, and `wrangler tail` shows it in production - so
// nobody can ever be locked out of their own app.

import { CODE_TTL_MINUTES } from "./otp.js";

const RESEND_ENDPOINT = "https://api.resend.com/emails";

const message = (code) => ({
    subject: `${code} is your TeachSuite sign-in code`,
    text:
        `Your TeachSuite sign-in code is ${code}.\n\n` +
        `It expires in ${CODE_TTL_MINUTES} minutes. ` +
        `If you did not ask to sign in, you can ignore this email.`,
    html:
        `<p>Your TeachSuite sign-in code is <strong style="font-size:20px;letter-spacing:2px">${code}</strong>.</p>` +
        `<p>It expires in ${CODE_TTL_MINUTES} minutes. If you did not ask to sign in, you can ignore this email.</p>`,
});

export const sendLoginCode = async (env, email, code) => {
    const from = env.EMAIL_FROM;
    const key = env.RESEND_API_KEY;
    if (!from || !key) {
        console.log(`[TeachSuite] sign-in code for ${email}: ${code}`);
        return false;
    }
    try {
        const response = await fetch(RESEND_ENDPOINT, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${key}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ from, to: [email], ...message(code) }),
        });
        if (!response.ok) {
            console.error(
                `Sign-in email failed (${response.status}):`,
                await response.text(),
            );
            console.log(`[TeachSuite] sign-in code for ${email}: ${code}`);
            return false;
        }
        return true;
    } catch (caught) {
        console.error("Sign-in email failed:", caught);
        console.log(`[TeachSuite] sign-in code for ${email}: ${code}`);
        return false;
    }
};
