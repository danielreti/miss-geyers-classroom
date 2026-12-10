import { Link } from "react-router-dom";
import { CHANGELOG } from "./changelog.js";
import "./Changelog.css";

export default function Changelog() {
    return (
        <main className="changelog-page">
            <header className="changelog-head">
                <h2>Changelog</h2>
                <p className="changelog-lede">
                    What has changed, newest first.
                </p>
            </header>

            <ol className="changelog-list">
                {CHANGELOG.map((entry) => (
                    <li
                        className="changelog-entry"
                        key={`${entry.version}-${entry.title}`}
                    >
                        <div className="changelog-when">
                            <span className="changelog-version">
                                v{entry.version}
                            </span>
                            {entry.date && (
                                <span className="changelog-date">
                                    {entry.date}
                                </span>
                            )}
                        </div>
                        <div className="changelog-what">
                            <h3>{entry.title}</h3>
                            <ul>
                                {entry.items.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    </li>
                ))}
            </ol>

            <p className="changelog-foot">
                Have an idea for the next entry?{" "}
                <Link to="/feedback">Post it on the Ideas &amp; Bugs board.</Link>
            </p>
        </main>
    );
}
