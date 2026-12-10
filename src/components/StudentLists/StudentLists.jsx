import { useEffect, useState } from "react";
import { useStudentLists } from "./studentLists-context.js";
import "./StudentLists.css";

/**
 * A text field that saves on blur or Enter, and puts the old name back when
 * the change is rejected (a clash or an empty name). `grow` sizes the field
 * to its contents, for the student chips.
 */
function NameField({ value, onSave, label, className, grow = false }) {
    const [draft, setDraft] = useState(value);

    useEffect(() => {
        setDraft(value);
    }, [value]);

    const save = () => {
        if (draft.trim() === value.trim()) {
            setDraft(value);
            return;
        }
        const result = onSave(draft);
        if (result?.error) setDraft(value);
    };

    const style = grow
        ? { width: `${Math.max(draft.length + 2, 7)}ch` }
        : undefined;

    return (
        <input
            className={className}
            style={style}
            value={draft}
            aria-label={label}
            spellCheck="false"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
                if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
                }
                if (event.key === "Escape") {
                    setDraft(value);
                    event.currentTarget.blur();
                }
            }}
        />
    );
}

function ListCard({
    name,
    students,
    active,
    onActivate,
    onRename,
    onDelete,
    onDuplicate,
    onAddStudent,
    onRenameStudent,
    onRemoveStudent,
    onError,
}) {
    const [draft, setDraft] = useState("");

    const add = (event) => {
        event.preventDefault();
        const result = onAddStudent(name, draft);
        if (result?.error) onError(result.error);
        else setDraft("");
    };

    return (
        <section className={`student-lists-card${active ? " active" : ""}`}>
            <header className="student-lists-card-head">
                <NameField
                    value={name}
                    onSave={(next) => onRename(name, next)}
                    label="List name"
                    className="student-lists-name"
                />
                <span className="student-lists-count">
                    {students.length} student{students.length === 1 ? "" : "s"}
                </span>
            </header>
            <div className="student-lists-students">
                {students.length === 0 && (
                    <p className="student-lists-hint">No students yet.</p>
                )}
                {students.map((student, index) => (
                    <div
                        className="student-lists-student"
                        key={`${index}-${student}`}
                    >
                        <NameField
                            value={student}
                            grow
                            onSave={(next) =>
                                onRenameStudent(name, index, next)
                            }
                            label={`Student ${index + 1} on ${name}`}
                            className="student-lists-student-name"
                        />
                        <button
                            type="button"
                            className="student-lists-remove"
                            title="Remove this student"
                            aria-label={`Remove ${student} from ${name}`}
                            onClick={() => onRemoveStudent(name, index)}
                        >
                            ×
                        </button>
                    </div>
                ))}
            </div>
            <form className="student-lists-add" onSubmit={add}>
                <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder="Add a student"
                    aria-label={`Add a student to ${name}`}
                />
                <button type="submit" className="student-lists-btn">
                    Add
                </button>
            </form>
            <div className="student-lists-card-actions">
                <button
                    type="button"
                    className="student-lists-btn"
                    disabled={active}
                    onClick={() => onActivate(name)}
                >
                    {active ? "Active list" : "Make active"}
                </button>
                <button
                    type="button"
                    className="student-lists-btn"
                    onClick={() => onDuplicate(name)}
                >
                    Duplicate
                </button>
                <button
                    type="button"
                    className="student-lists-btn danger"
                    onClick={() => onDelete(name)}
                >
                    Delete list
                </button>
            </div>
        </section>
    );
}

export default function StudentLists() {
    const {
        lists,
        listNames,
        selectedKey,
        setSelectedKey,
        createList,
        renameList,
        deleteList,
        duplicateList,
        addStudent,
        renameStudent,
        removeStudent,
        cloud,
    } = useStudentLists();
    const [newName, setNewName] = useState("");
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const report = (result) => {
        setError(result?.error ?? "");
        return result;
    };

    const submitNewList = (event) => {
        event.preventDefault();
        const result = createList(newName);
        if (report(result).error) return;
        setNewName("");
        setNotice(`Created ${result.name}.`);
    };

    const rename = (oldName, nextName) => {
        const result = report(renameList(oldName, nextName));
        if (!result.error && result.name !== oldName) {
            setNotice(`Renamed ${oldName} to ${result.name}.`);
        }
        return result;
    };

    const duplicate = (name) => {
        const result = report(duplicateList(name));
        if (!result.error) setNotice(`Duplicated ${name} as ${result.name}.`);
        return result;
    };

    const remove = (name) => {
        if (
            !window.confirm(
                `Delete the list ${name}? It is removed from this device and your account.`,
            )
        ) {
            return;
        }
        const result = report(deleteList(name));
        if (!result.error) setNotice(`Deleted ${name}.`);
    };

    const add = (listName, student) => report(addStudent(listName, student));
    const editStudent = (listName, index, student) =>
        report(renameStudent(listName, index, student));
    const dropStudent = (listName, index) =>
        report(removeStudent(listName, index));

    return (
        <main className="student-lists-page">
            <header className="student-lists-head">
                <h2>Student Lists</h2>
                <p className="student-lists-hint">
                    These lists feed the Student Picker and Group Maker.
                    {cloud.signedIn
                        ? " Changes are saved to your account, so they follow you to every device."
                        : " Changes stay on this device — sign in to sync them across devices."}
                </p>
                {cloud.syncing && (
                    <p className="student-lists-hint">
                        Checking your account…
                    </p>
                )}
            </header>

            {error && (
                <p className="student-lists-error" role="alert">
                    {error}
                </p>
            )}
            {notice && !error && (
                <p className="student-lists-notice" role="status">
                    {notice}
                </p>
            )}

            <form className="student-lists-new" onSubmit={submitNewList}>
                <input
                    value={newName}
                    onChange={(event) => setNewName(event.target.value)}
                    placeholder="New list name, e.g. Reading Group"
                    aria-label="New list name"
                />
                <button type="submit" className="student-lists-btn primary">
                    Create list
                </button>
            </form>

            {listNames.length === 0 ? (
                <p className="student-lists-empty">
                    No lists yet — create your first one above.
                </p>
            ) : (
                <div className="student-lists-grid">
                    {listNames.map((name) => (
                        <ListCard
                            key={name}
                            name={name}
                            students={lists[name] ?? []}
                            active={name === selectedKey}
                            onActivate={setSelectedKey}
                            onRename={rename}
                            onDelete={remove}
                            onDuplicate={duplicate}
                            onAddStudent={add}
                            onRenameStudent={editStudent}
                            onRemoveStudent={dropStudent}
                            onError={setError}
                        />
                    ))}
                </div>
            )}
        </main>
    );
}
