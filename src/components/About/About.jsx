import { Link } from "react-router-dom";
import "./About.css";

export default function About() {
    return (
        <main className="about-page">
            <header className="about-head">
                <h2>About Miss Geyer&rsquo;s Classroom</h2>
                <p className="about-lede">
                    A set of small tools for the classroom: a student picker,
                    group maker, endless whiteboard, handwriting practice,
                    timers, games and a teacher planner.
                </p>
            </header>

            <section className="about-card">
                <h3>Built for the classroom</h3>
                <p>
                    Everything here is meant to be opened on the classroom
                    screen and used straight away: pick students fairly, make
                    groups that respect your rules, draw on an endless canvas,
                    practise letter formation, keep time, and plan the week.
                </p>
            </section>

            <section className="about-card">
                <h3>Accounts are optional</h3>
                <p>
                    Every tool works without signing in — your work is kept in
                    this browser. Creating an account adds two things: your
                    whiteboard, planner, game progress and student lists sync to
                    every device, and you can turn on two-factor sign-in with an
                    authenticator app.
                </p>
            </section>

            <section className="about-card">
                <h3>Your data</h3>
                <p>
                    Accounts and synced work are stored in Cloudflare, and
                    nothing else is collected — no ads, no trackers, no
                    analytics. Small preferences like the theme stay on this
                    device. You can delete your account and everything in it at
                    any time from the account page.
                </p>
            </section>

            <section className="about-card">
                <h3>Ideas &amp; bugs</h3>
                <p>
                    Spotted something wrong, or want a new tool? Post it on the
                    board and vote for what matters most — everyone signed in
                    sees the same list.
                </p>
                <div className="about-actions">
                    <Link className="about-btn primary" to="/feedback">
                        Ideas &amp; Bugs
                    </Link>
                    <Link className="about-btn" to="/changelog">
                        Changelog
                    </Link>
                </div>
            </section>
        </main>
    );
}
