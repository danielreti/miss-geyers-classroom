import { Routes, Route } from "react-router-dom";

import InfiniteCanvas from "./components/InfiniteCanvas/InfiniteCanvas";
import OnTheBeat from "./components/OnTheBeat/OnTheBeat";
import HomePage from "./components/HomePage/HomePage";
import StudentPicker from "./components/StudentPicker/StudentPicker";
import GroupMaker from "./components/GroupMaker/GroupMaker";
import CountdownTimer from "./components/CountdownTimer/CountdownTimer";
import Handwriting from "./components/Handwriting/Handwriting";
import TeacherPlanner from "./components/TeacherPlanner/TeacherPlanner.jsx";
import SoundTrails from "./components/SoundTrails/SoundTrails.jsx";
import StudentLists from "./components/StudentLists/StudentLists.jsx";
import Feedback from "./components/Feedback/Feedback.jsx";
import About from "./components/About/About.jsx";
import Changelog from "./components/Changelog/Changelog.jsx";
import { useStudentLists } from "./components/StudentLists/studentLists-context.js";
import AccountPage from "./auth/AccountPage.jsx";

export default function AppRoutes() {
    const { lists, listNames, selectedKey, setSelectedKey } = useStudentLists();
    const studentList = selectedKey ? (lists[selectedKey] ?? []) : [];
    return (
        <Routes>
            <Route path="/whiteboard" element={<InfiniteCanvas />} />
            <Route path="/beatGame" element={<OnTheBeat />} />
            <Route
                path="/picker"
                element={<StudentPicker studentList={studentList} />}
            />
            <Route
                path="/"
                element={
                    <HomePage
                        studentListKey={selectedKey}
                        setStudentListKey={setSelectedKey}
                        studentListOptions={listNames}
                    />
                }
            />
            <Route
                path="/groups"
                element={<GroupMaker studentList={studentList} />}
            />
            <Route path="/timer" element={<CountdownTimer />} />
            <Route path="/handwriting" element={<Handwriting />} />
            <Route path="/planner" element={<TeacherPlanner />} />
            <Route path="/sound-trails" element={<SoundTrails />} />
            <Route path="/students" element={<StudentLists />} />
            <Route path="/feedback" element={<Feedback />} />
            <Route path="/about" element={<About />} />
            <Route path="/changelog" element={<Changelog />} />
            <Route path="/account" element={<AccountPage />} />
        </Routes>
    );
}

