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

export default function AppRoutes({
    studentListKey,
    setStudentListKey,
    studentList,
    studentListOptions,
}) {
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
                        studentListKey={studentListKey}
                        setStudentListKey={setStudentListKey}
                        studentListOptions={studentListOptions}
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
        </Routes>
    );
}
