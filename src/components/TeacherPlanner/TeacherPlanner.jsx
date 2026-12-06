import { useEffect, useRef } from "react";
import "./TeacherPlanner.css";
import { initTeacherPlanner } from "./TeacherPlanner.logic.js";

export default function TeacherPlanner() {
    const pageRef = useRef(null);
    const rootRef = useRef(null);

    useEffect(() => {
        const root = pageRef.current;
        const cleanup = initTeacherPlanner(root);
        return cleanup;
    }, []);

    return (
        <div className="teacher-planner-page" ref={pageRef}>
            <header>
                <h1 id="ttl">Weekly planner<small id="sub">Term 4 2026</small></h1>
                <span id="saved" aria-live="polite" />
                <nav>
                    <a href="#today">Today</a>
                    <a href="#week">Week</a>
                    <a href="#setup">Setup</a>
                </nav>
            </header>
            <main id="app" ref={rootRef} />
            <dialog id="dlg">
                <form id="dform" method="dialog">
                    <h3 id="dttl">Edit lesson</h3>
                    <label htmlFor="fs" id="lfs">Subject</label>
                    <input id="fs" list="sublist" autoComplete="off" />
                    <datalist id="sublist" />
                    <div id="lessonOnly">
                        <label htmlFor="fn">Notes</label>
                        <textarea id="fn" rows="3" />
                        <label htmlFor="fu">Lesson link</label>
                        <input id="fu" type="url" placeholder="https://…" />
                    </div>
                    <label className="chk">
                        <input type="checkbox" id="fall" /> <span id="lall">Same for every day this week</span>
                    </label>
                    <label className="chk" id="lrep">
                        <input type="checkbox" id="frep" /> Every week (standing duty)
                    </label>
                    <div className="act">
                        <button type="button" id="fclear">Clear</button>
                        <button type="button" id="fcancel">Cancel</button>
                        <button className="pri" id="fsave">Save</button>
                    </div>
                </form>
            </dialog>
            <dialog id="mdlg">
                <form id="mform" method="dialog">
                    <h3 id="mttl">Meeting</h3>
                    <label htmlFor="mt">Time</label><input id="mt" type="time" required />
                    <label htmlFor="mti">What</label><input id="mti" placeholder="e.g. Stage meeting" required />
                    <label htmlFor="mn">Notes</label><input id="mn" placeholder="Room, who, what to bring" />
                    <label className="chk"><input type="checkbox" id="mrep" /> Every week on this day</label>
                    <div className="act">
                        <button type="button" id="mdel1" hidden>Remove this week</button>
                        <button type="button" id="mdelall" hidden>Remove every week</button>
                        <button type="button" id="mcancel">Cancel</button>
                        <button className="pri" id="msave">Save</button>
                    </div>
                </form>
            </dialog>
        </div>
    );
}
