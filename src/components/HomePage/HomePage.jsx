import { Link } from "react-router-dom";
import "./HomePage.css";
import ToolIcon from "../AppShell/ToolIcon.jsx";
import { TOOL_GROUPS } from "../AppShell/tools.js";

export default function HomePage({
    studentListKey,
    setStudentListKey,
    studentListOptions,
}) {
    return (
        <div className="home-page">
            <header className="home-hero">
                <h2>Welcome to Miss Geyer&rsquo;s Classroom</h2>
                <p>Pick a tool to get started.</p>
            </header>

            <div className="home-list-picker">
                <label htmlFor="student-list-select">Student list</label>
                {studentListOptions.length > 0 ? (
                    <select
                        id="student-list-select"
                        value={studentListKey ?? ""}
                        onChange={(event) =>
                            setStudentListKey(event.target.value)
                        }
                    >
                        {studentListOptions.map((key) => (
                            <option value={key} key={key}>
                                {key}
                            </option>
                        ))}
                    </select>
                ) : (
                    <span className="home-list-empty">No lists yet</span>
                )}
                <Link className="home-list-manage" to="/students">
                    Edit lists
                </Link>
            </div>

            {TOOL_GROUPS.map((group) => (
                <section
                    key={group.id}
                    className="home-group"
                    aria-label={group.label}
                >
                    <h3 className="home-group-title">{group.label}</h3>
                    <div className="home-grid">
                        {group.tools.map((tool) => (
                            <Link
                                key={tool.path}
                                to={tool.path}
                                className="home-card"
                            >
                                <span className="home-card-icon">
                                    <ToolIcon name={tool.icon} size={22} />
                                </span>
                                <span className="home-card-body">
                                    <span className="home-card-title">
                                        {tool.label}
                                    </span>
                                    <span className="home-card-desc">
                                        {tool.description}
                                    </span>
                                </span>
                                <ToolIcon
                                    name="chevron"
                                    size={18}
                                    className="home-card-arrow"
                                />
                            </Link>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}
