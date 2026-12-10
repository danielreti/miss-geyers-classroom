// Pure helpers for the student lists document: create, rename and delete
// lists, and edit the students inside them. Kept free of React so it can be
// exercised with Node, like the other *.logic.js modules.

export const MAX_LIST_NAME = 40;
export const MAX_STUDENT_NAME = 40;

const normalize = (value) => String(value ?? "").trim();

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

/** Names of every list, in insertion order. */
export const listNames = (lists) => Object.keys(lists);

/**
 * Turns stored JSON (a string or a parsed object) into a clean lists object,
 * or null when it is not usable. Names are trimmed, blanks dropped and
 * duplicates removed so a hand-edited file cannot break the pickers.
 */
export const parseLists = (value) => {
    let raw = value;
    if (typeof raw === "string") {
        try {
            raw = JSON.parse(raw);
        } catch {
            return null;
        }
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const lists = {};
    for (const [key, students] of Object.entries(raw)) {
        const name = normalize(key).slice(0, MAX_LIST_NAME);
        if (!name || !Array.isArray(students) || lists[name]) continue;
        const clean = [];
        for (const student of students) {
            const text = normalize(student).slice(0, MAX_STUDENT_NAME);
            if (text && !clean.some((existing) => sameName(existing, text))) {
                clean.push(text);
            }
        }
        lists[name] = clean;
    }
    return lists;
};

export const serializeLists = (lists) => JSON.stringify(lists);

/** Why a list name cannot be used, or null when it is fine. */
export const listNameProblem = (name, lists, { ignore = null } = {}) => {
    const trimmed = normalize(name);
    if (!trimmed) return "Give the list a name.";
    if (trimmed.length > MAX_LIST_NAME) {
        return `List names can be up to ${MAX_LIST_NAME} characters.`;
    }
    const clash = listNames(lists).find(
        (key) => key !== ignore && sameName(key, trimmed),
    );
    if (clash) return `There is already a list called ${clash}.`;
    return null;
};

/** Why a student name cannot be used on this list, or null when it is fine. */
export const studentNameProblem = (
    students,
    name,
    { ignoreIndex = -1 } = {},
) => {
    const trimmed = normalize(name);
    if (!trimmed) return "Type a student's name first.";
    if (trimmed.length > MAX_STUDENT_NAME) {
        return `Names can be up to ${MAX_STUDENT_NAME} characters.`;
    }
    const clash = students.find(
        (student, index) => index !== ignoreIndex && sameName(student, trimmed),
    );
    if (clash) return `${clash} is already on this list.`;
    return null;
};

// Each action returns { lists } with the new document, or { error } with a
// message for the teacher. The originals are never mutated.

export const createList = (lists, name) => {
    const problem = listNameProblem(name, lists);
    if (problem) return { error: problem };
    const trimmed = normalize(name);
    return { lists: { ...lists, [trimmed]: [] }, name: trimmed };
};

export const renameList = (lists, oldName, newName) => {
    const problem = listNameProblem(newName, lists, { ignore: oldName });
    if (problem) return { error: problem };
    const trimmed = normalize(newName);
    if (trimmed === oldName) return { lists, name: oldName };
    const next = {};
    for (const [key, students] of Object.entries(lists)) {
        if (key === oldName) next[trimmed] = students;
        else next[key] = students;
    }
    return { lists: next, name: trimmed };
};

export const deleteList = (lists, name) => {
    const next = { ...lists };
    delete next[name];
    return { lists: next };
};

const copyNameFor = (name, attempt) => {
    const suffix = attempt === 1 ? " copy" : ` copy ${attempt}`;
    const base = name.slice(0, Math.max(MAX_LIST_NAME - suffix.length, 1));
    return `${base}${suffix}`;
};

/** Copies a list (students included) under the first free " copy" name. */
export const duplicateList = (lists, name) => {
    const students = lists[name];
    if (!students) return { error: "That list is no longer there." };
    for (let attempt = 1; attempt <= 99; attempt += 1) {
        const candidate = copyNameFor(name, attempt);
        if (listNameProblem(candidate, lists)) continue;
        const next = {};
        for (const [key, value] of Object.entries(lists)) {
            next[key] = value;
            if (key === name) next[candidate] = [...students];
        }
        return { lists: next, name: candidate };
    }
    return { error: "Too many copies of this list already." };
};

export const addStudent = (lists, listName, name) => {
    const students = lists[listName] ?? [];
    const problem = studentNameProblem(students, name);
    if (problem) return { error: problem };
    return {
        lists: { ...lists, [listName]: [...students, normalize(name)] },
    };
};

export const renameStudent = (lists, listName, index, newName) => {
    const students = lists[listName] ?? [];
    if (index < 0 || index >= students.length) return { lists };
    const problem = studentNameProblem(students, newName, {
        ignoreIndex: index,
    });
    if (problem) return { error: problem };
    const trimmed = normalize(newName);
    return {
        lists: {
            ...lists,
            [listName]: students.map((student, i) =>
                i === index ? trimmed : student,
            ),
        },
    };
};

export const removeStudent = (lists, listName, index) => {
    const students = lists[listName] ?? [];
    return {
        lists: {
            ...lists,
            [listName]: students.filter((_, i) => i !== index),
        },
    };
};

/** [{ name, count }] for summaries. */
export const listsSummary = (lists) =>
    listNames(lists).map((name) => ({
        name,
        count: (lists[name] ?? []).length,
    }));
