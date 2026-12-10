import { createContext, useContext } from "react";

export const StudentListsContext = createContext(null);

export const useStudentLists = () => useContext(StudentListsContext);

export const LISTS_LOCAL_KEY = "gg-student-lists-v1";
export const LISTS_SELECTED_KEY = "gg-student-lists-selected";
