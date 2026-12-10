// Release notes for the Changelog page. Newest first. Each entry is
// { version, date, title, items: [...] } - edit this file freely, it is the
// only place the page reads from.

export const CHANGELOG = [
    {
        version: "1.5",
        date: "December 2026",
        title: "Ideas & Bugs, About and Changelog",
        items: [
            "New Ideas & Bugs board: post feature requests, bug reports and comments, reply to each other and vote on what matters most.",
            "An About page and this changelog.",
            "Handwriting: long words wrap onto extra lines of sky, grass and dirt instead of scrolling sideways, and the controls no longer shift the board.",
            "Student lists can be duplicated, and clicking a name without changing it no longer shows a rename message.",
        ],
    },
    {
        version: "1.4",
        date: "December 2026",
        title: "Student lists",
        items: [
            "Create, rename, delete and duplicate student lists; add, edit and remove students.",
            "Lists sync with your account, so the picker and group maker use the same lists on every device.",
        ],
    },
    {
        version: "1.3",
        date: "December 2026",
        title: "Accounts, sync and two-factor",
        items: [
            "Create an account (optional) to sync your whiteboard, planner and Sound Trails progress across devices.",
            "Two-factor sign-in with an authenticator app, plus one-time recovery codes.",
            "The app moved to Cloudflare, so it loads faster and keeps your work in step.",
        ],
    },
    {
        version: "1.2",
        date: "2026",
        title: "Infinite Canvas rebuild",
        items: [
            "A new whiteboard engine with pan, zoom and multiple boards.",
            "Eraser modes, a colour picker, and widgets: dice, countdown, calendar and days-until.",
            "Grids and snapping to keep handwriting and drawings tidy.",
        ],
    },
    {
        version: "1.1",
        date: "2026",
        title: "Sound Trails and the planner",
        items: [
            "Sound Trails: trace letter trails to build phonics words, with progress saved.",
            "Teacher Planner: weekly timetable, duties, meetings and to-dos.",
        ],
    },
    {
        version: "1.0",
        date: "2026",
        title: "The first classroom tools",
        items: [
            "Student Picker and Group Maker, with rules like can't-be-with.",
            "Countdown Timer, On The Beat and Handwriting with animated letter formation.",
        ],
    },
];
