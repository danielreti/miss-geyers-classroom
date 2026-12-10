import { useEffect, useState } from "react";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export default function CalendarWidget() {
    const [offset, setOffset] = useState(0);
    const [today, setToday] = useState(() => new Date());

    useEffect(() => {
        const id = window.setInterval(() => setToday(new Date()), 60000);
        return () => window.clearInterval(id);
    }, []);

    const base = new Date(
        today.getFullYear(),
        today.getMonth() + offset,
        1,
    );
    const monthLabel = base.toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
    });
    // Monday-first, matching the classroom week.
    const leading = (base.getDay() + 6) % 7;
    const daysInMonth = new Date(
        base.getFullYear(),
        base.getMonth() + 1,
        0,
    ).getDate();
    const cells = [];
    for (let i = 0; i < leading; i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);
    while (cells.length % 7 !== 0) cells.push(null);

    return (
        <div className="widget-calendar">
            <div className="widget-calendar-head">
                <button
                    type="button"
                    className="widget-btn icon"
                    onClick={() => setOffset((value) => value - 1)}
                    aria-label="Previous month"
                >
                    ‹
                </button>
                <span className="widget-calendar-month">{monthLabel}</span>
                <button
                    type="button"
                    className="widget-btn icon"
                    onClick={() => setOffset((value) => value + 1)}
                    aria-label="Next month"
                >
                    ›
                </button>
                <button
                    type="button"
                    className="widget-btn"
                    onClick={() => setOffset(0)}
                    disabled={offset === 0}
                >
                    Today
                </button>
            </div>
            <div className="widget-calendar-week">
                {WEEKDAYS.map((day) => (
                    <span key={day}>{day.slice(0, 1)}</span>
                ))}
            </div>
            <div className="widget-calendar-grid">
                {cells.map((day, index) => {
                    const isToday =
                        day !== null &&
                        offset === 0 &&
                        day === today.getDate();
                    return (
                        <span
                            key={index}
                            className={`widget-calendar-day${
                                day === null ? " blank" : ""
                            }${isToday ? " today" : ""}`}
                        >
                            {day ?? ""}
                        </span>
                    );
                })}
            </div>
        </div>
    );
}
