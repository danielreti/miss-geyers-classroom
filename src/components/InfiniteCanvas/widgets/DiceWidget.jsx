import { useEffect, useRef, useState } from "react";

// Dot positions as percentages of the die face, classic d6 layouts.
const DOTS = {
    1: [[50, 50]],
    2: [
        [30, 30],
        [70, 70],
    ],
    3: [
        [30, 30],
        [50, 50],
        [70, 70],
    ],
    4: [
        [30, 30],
        [70, 30],
        [30, 70],
        [70, 70],
    ],
    5: [
        [30, 30],
        [70, 30],
        [50, 50],
        [30, 70],
        [70, 70],
    ],
    6: [
        [30, 30],
        [70, 30],
        [30, 50],
        [70, 50],
        [30, 70],
        [70, 70],
    ],
};

const MIN_SIDES = 2;
const MAX_SIDES = 100;

export default function DiceWidget({ config, onConfig }) {
    const rawSides = Number.isFinite(config?.sides) ? config.sides : 6;
    const sides = Math.min(MAX_SIDES, Math.max(MIN_SIDES, Math.round(rawSides)));
    const [value, setValue] = useState(() => 1 + Math.floor(Math.random() * sides));
    const [rolling, setRolling] = useState(false);
    const timerRef = useRef(0);

    useEffect(() => () => window.clearInterval(timerRef.current), []);

    const roll = () => {
        if (rolling) return;
        setRolling(true);
        let ticks = 0;
        timerRef.current = window.setInterval(() => {
            setValue(1 + Math.floor(Math.random() * sides));
            ticks += 1;
            if (ticks >= 9) {
                window.clearInterval(timerRef.current);
                setRolling(false);
            }
        }, 80);
    };

    const changeSides = (next) => {
        if (!Number.isFinite(next)) return;
        onConfig({
            sides: Math.min(MAX_SIDES, Math.max(MIN_SIDES, Math.round(next))),
        });
    };

    const face = Math.min(value, sides);

    return (
        <div className="widget-dice">
            <div className={`widget-die${rolling ? " rolling" : ""}`}>
                {sides === 6 ? (
                    DOTS[face].map(([left, top], index) => (
                        <span
                            key={index}
                            style={{ left: `${left}%`, top: `${top}%` }}
                        />
                    ))
                ) : (
                    <div className="widget-die-number">{face}</div>
                )}
            </div>
            <button
                type="button"
                className="widget-btn primary"
                onClick={roll}
                disabled={rolling}
            >
                {rolling ? "Rolling…" : "Roll"}
            </button>
            <div className="widget-dice-sides">
                <button
                    type="button"
                    className="widget-btn icon"
                    onClick={() => changeSides(sides - 1)}
                    disabled={sides <= MIN_SIDES}
                    aria-label="Fewer sides"
                    title="Fewer sides"
                >
                    −
                </button>
                <label className="widget-dice-sides-field">
                    <input
                        type="number"
                        min={MIN_SIDES}
                        max={MAX_SIDES}
                        value={sides}
                        onChange={(event) =>
                            changeSides(
                                Number.parseInt(event.target.value, 10),
                            )
                        }
                        aria-label="Number of sides"
                        title="Number of sides"
                    />
                    <span>sides</span>
                </label>
                <button
                    type="button"
                    className="widget-btn icon"
                    onClick={() => changeSides(sides + 1)}
                    disabled={sides >= MAX_SIDES}
                    aria-label="More sides"
                    title="More sides"
                >
                    +
                </button>
            </div>
        </div>
    );
}

