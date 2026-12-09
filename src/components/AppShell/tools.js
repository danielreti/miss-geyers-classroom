// Single source of truth for the tools shown in the sidebar and on the home page.
// Add a new tool here and it appears in both places automatically.
export const TOOLS = [
    {
        path: "/picker",
        label: "Student Picker",
        description: "Randomly pick students or groups of students.",
        icon: "picker",
    },
    {
        path: "/groups",
        label: "Group Maker",
        description: "Build fair groups with rules like \u201ccan\u2019t be with\u201d.",
        icon: "groups",
    },
    {
        path: "/whiteboard",
        label: "Infinite Canvas",
        description: "Draw, pan and zoom on an endless whiteboard.",
        icon: "canvas",
    },
    {
        path: "/handwriting",
        label: "Handwriting",
        description: "Animate letter formation for any word.",
        icon: "handwriting",
    },
    {
        path: "/planner",
        label: "Teacher Planner",
        description: "Weekly timetable, duties, meetings and to-dos.",
        icon: "planner",
    },
    {
        path: "/sound-trails",
        label: "Sound Trails",
        description: "Trace letter trails to build phonics words.",
        icon: "sound",
    },
    {
        path: "/timer",
        label: "Countdown Timer",
        description: "A big classroom timer with an alarm.",
        icon: "timer",
    },
    {
        path: "/beatGame",
        label: "On The Beat",
        description: "Say the words on the beat rhythm game.",
        icon: "beat",
    },
];

export const HOME_PATH = "/";

export function toolForPath(pathname) {
    return TOOLS.find((tool) => tool.path === pathname);
}
