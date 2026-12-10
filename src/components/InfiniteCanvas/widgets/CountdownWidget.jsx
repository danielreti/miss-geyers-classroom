import { useEffect, useState } from "react";

const PRESETS = [1, 3, 5, 10];

const format = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
};

export default function CountdownWidget() {
    const [total, setTotal] = useState(300);
    const [remaining, setRemaining] = useState(300);
    const [running, setRunning] = useState(false);
    const [customMin, setCustomMin] = useState("5");
    const [customSec, setCustomSec] = useState("0");

    useEffect(() => {
        if (!running) return undefined;
        const id = window.setInterval(() => {
            setRemaining((value) => Math.max(0, value - 1));
        }, 1000);
        return () => window.clearInterval(id);
    }, [running]);

    useEffect(() => {
        if (running && remaining === 0) setRunning(false);
    }, [running, remaining]);

    const choose = (seconds) => {
        setRunning(false);
        setTotal(seconds);
        setRemaining(seconds);
    };

    const applyCustom = () => {
        const minutes = Math.max(
            0,
            Math.min(99, Number.parseInt(customMin, 10) || 0),
        );
        const seconds = Math.max(
            0,
            Math.min(59, Number.parseInt(customSec, 10) || 0),
        );
        const next = minutes * 60 + seconds;
        if (next <= 0) return;
        choose(next);
    };

    const finished = remaining === 0 && total > 0;

    return (
        <div className="widget-timer">
            <p
                className={`widget-timer-display${finished ? " finished" : ""}`}
                aria-live="polite"
            >
                {finished ? "Time's up!" : format(remaining)}
            </p>
            <div className="widget-timer-row">
                <button
                    type="button"
                    className="widget-btn primary"
                    onClick={() => setRunning((value) => !value)}
                    disabled={remaining === 0}
                >
                    {running ? "Pause" : "Start"}
                </button>
                <button
                    type="button"
                    className="widget-btn"
                    onClick={() => {
                        setRunning(false);
                        setRemaining(total);
                    }}
                >
                    Reset
                </button>
            </div>
            <div className="widget-timer-row">
                {PRESETS.map((minutes) => (
                    <button
                        key={minutes}
                        type="button"
                        className={`widget-btn${
                            total === minutes * 60 ? " active" : ""
                        }`}
                        onClick={() => choose(minutes * 60)}
                    >
                        {minutes} min
                    </button>
                ))}
            </div>
            <div className="widget-timer-row">
                <input
                    type="number"
                    className="widget-time-input"
                    min="0"
                    max="99"
                    value={customMin}
                    onChange={(event) => setCustomMin(event.target.value)}
                    aria-label="Minutes"
                    title="Minutes"
                />
                <span className="widget-time-colon">:</span>
                <input
                    type="number"
                    className="widget-time-input"
                    min="0"
                    max="59"
                    value={customSec}
                    onChange={(event) => setCustomSec(event.target.value)}
                    aria-label="Seconds"
                    title="Seconds"
                />
                <button
                    type="button"
                    className="widget-btn"
                    onClick={applyCustom}
                    title="Set a custom time"
                >
                    Set
                </button>
            </div>
        </div>
    );
}
