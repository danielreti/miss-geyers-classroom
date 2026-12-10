// Single source of truth for the tools shown in the sidebar and on the home
// page. Add a new tool to a group here and it appears in both places
// automatically.
export const TOOL_GROUPS = [
    {
        id: "tools",
        label: "Tools",
        tools: [
            {
                path: "/picker",
                label: "Student Picker",
                description: "Randomly pick students or groups of students.",
                icon: "picker",
            },
            {
                path: "/groups",
                label: "Group Maker",
                description:
                    "Build fair groups with rules like \u201ccan\u2019t be with\u201d.",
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
                path: "/timer",
                label: "Countdown Timer",
                description: "A big classroom timer with an alarm.",
                icon: "timer",
            },
        ],
    },
    {
        id: "games",
        label: "Games",
        tools: [
            {
                path: "/beatGame",
                label: "On The Beat",
                description: "Say the words on the beat rhythm game.",
                icon: "beat",
            },
            {
                path: "/sound-trails",
                label: "Sound Trails",
                description: "Trace letter trails to build phonics words.",
                icon: "sound",
            },
        ],
    },
    {
        id: "teacher",
        label: "Teacher",
        tools: [
            {
                path: "/students",
                label: "Student Lists",
                description:
                    "Create and edit the lists used by the picker and group maker.",
                icon: "students",
            },
            {
                path: "/planner",
                label: "Teacher Planner",
                description: "Weekly timetable, duties, meetings and to-dos.",
                icon: "planner",
            },
        ],
    },
    {
        id: "about",
        label: "About",
        tools: [
            {
                path: "/feedback",
                label: "Ideas & Bugs",
                description:
                    "Request features, report bugs and vote on what is next.",
                icon: "feedback",
            },
            {
                path: "/about",
                label: "About",
                description: "What this app is and how your data is handled.",
                icon: "about",
            },
            {
                path: "/changelog",
                label: "Changelog",
                description: "What has changed in each release.",
                icon: "changelog",
            },
        ],
    },
];

/** Flat list of every tool, e.g. for looking one up by path. */
export const TOOLS = TOOL_GROUPS.flatMap((group) => group.tools);

export const HOME_PATH = "/";

export function toolForPath(pathname) {
    return TOOLS.find((tool) => tool.path === pathname);
}
