import { useEffect, useState } from "react";

const startOfToday = () => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
};

// Parsed by hand so "YYYY-MM-DD" means the local calendar day, not UTC.
const parseDate = (value) => {
    if (typeof value !== "string") return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
};

export default function DaysUntilWidget({ config, onConfig }) {
    const [today, setToday] = useState(startOfToday);

    useEffect(() => {
        const id = window.setInterval(() => setToday(startOfToday()), 60000);
        return () => window.clearInterval(id);
    }, []);

    const value = typeof config?.date === "string" ? config.date : "";
    const target = parseDate(value);
    let label = "Pick a date";
    if (target) {
        const days = Math.round((target - today) / 86400000);
        if (days === 0) label = "Today!";
        else if (days > 0) {
            label = `${days} day${days === 1 ? "" : "s"} until`;
        } else {
            label = `${-days} day${days === -1 ? "" : "s"} since`;
        }
    }

    return (
        <div className="widget-days">
            <input
                type="date"
                className="widget-date"
                value={value}
                onChange={(event) => onConfig({ date: event.target.value })}
                aria-label="Target date"
            />
            <p className={`widget-days-count${target ? "" : " empty"}`}>
                {label}
            </p>
            {target && (
                <p className="widget-days-date">
                    {target.toLocaleDateString(undefined, {
                        weekday: "long",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                    })}
                </p>
            )}
        </div>
    );
}
