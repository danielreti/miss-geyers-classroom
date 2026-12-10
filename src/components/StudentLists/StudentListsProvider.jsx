import { useCallback, useMemo, useState } from "react";
import DEFAULT_LISTS from "../studentList.js";
import { readLocal } from "../../sync/sync.js";
import { useCloudDocument } from "../../sync/useCloudDocument.js";
import CloudConflictDialog from "../../sync/CloudConflictDialog.jsx";
import {
    LISTS_LOCAL_KEY,
    LISTS_SELECTED_KEY,
    StudentListsContext,
} from "./studentLists-context.js";
import {
    addStudent,
    createList,
    deleteList,
    duplicateList,
    parseLists,
    removeStudent,
    renameList,
    renameStudent,
    serializeLists,
} from "./StudentLists.logic.js";

const readStoredLists = () => {
    const raw = readLocal(LISTS_LOCAL_KEY);
    return raw === null ? null : parseLists(raw);
};

const writeStoredLists = (lists) => {
    try {
        localStorage.setItem(LISTS_LOCAL_KEY, serializeLists(lists));
    } catch {
        // storage off — the account copy still gets the update
    }
};

const readStoredSelection = () => {
    try {
        return localStorage.getItem(LISTS_SELECTED_KEY) || null;
    } catch {
        return null;
    }
};

/**
 * Holds every student list for the whole app: the picker, the group maker and
 * the Student Lists page all read the same document. Lists live in
 * localStorage and, when signed in, sync to the account like the whiteboard
 * and planner. The built-in lists are only a seed for a fresh install.
 */
export default function StudentListsProvider({ children }) {
    const [lists, setLists] = useState(
        () => readStoredLists() ?? parseLists(DEFAULT_LISTS) ?? {},
    );
    const [selected, setSelected] = useState(readStoredSelection);

    const { conflict, syncing, signedIn, push, keepLocal, keepRemote } =
        useCloudDocument("student-lists", {
            getLocal: () => readLocal(LISTS_LOCAL_KEY),
            applyRemote: (json) => {
                const parsed = parseLists(json);
                if (!parsed) return;
                setLists(parsed);
                writeStoredLists(parsed);
            },
        });

    const listNames = Object.keys(lists);
    const selectedKey =
        selected && lists[selected] ? selected : (listNames[0] ?? null);

    const chooseList = useCallback((name) => {
        setSelected(name);
        try {
            localStorage.setItem(LISTS_SELECTED_KEY, name ?? "");
        } catch {
            // storage off — the choice just will not survive a reload
        }
    }, []);

    /** Applies an action result: state, storage and the account copy. */
    const commit = useCallback(
        (result) => {
            // Nothing to do for errors, or when the action was a no-op (for
            // example a rename that ended up unchanged).
            if (result?.error || !result?.lists || result.lists === lists) {
                return result;
            }
            setLists(result.lists);
            writeStoredLists(result.lists);
            push(serializeLists(result.lists));
            return result;
        },
        [lists, push],
    );

    const value = useMemo(() => {
        const create = (name) => {
            const result = commit(createList(lists, name));
            if (!result.error) chooseList(result.name);
            return result;
        };
        const rename = (oldName, newName) => {
            const result = commit(renameList(lists, oldName, newName));
            if (!result.error && selectedKey === oldName) {
                chooseList(result.name);
            }
            return result;
        };
        const remove = (name) => {
            const result = commit(deleteList(lists, name));
            if (!result.error && selectedKey === name) chooseList(null);
            return result;
        };
        const duplicate = (name) => {
            const result = commit(duplicateList(lists, name));
            if (!result.error) chooseList(result.name);
            return result;
        };
        return {
            lists,
            listNames,
            selectedKey,
            setSelectedKey: chooseList,
            createList: create,
            renameList: rename,
            deleteList: remove,
            duplicateList: duplicate,
            addStudent: (listName, name) =>
                commit(addStudent(lists, listName, name)),
            renameStudent: (listName, index, name) =>
                commit(renameStudent(lists, listName, index, name)),
            removeStudent: (listName, index) =>
                commit(removeStudent(lists, listName, index)),
            cloud: { conflict, syncing, signedIn, push, keepLocal, keepRemote },
        };
    }, [
        lists,
        listNames,
        selectedKey,
        chooseList,
        commit,
        conflict,
        syncing,
        signedIn,
        push,
        keepLocal,
        keepRemote,
    ]);

    return (
        <StudentListsContext.Provider value={value}>
            {children}
            <CloudConflictDialog cloud={value.cloud} label="student lists" />
        </StudentListsContext.Provider>
    );
}
