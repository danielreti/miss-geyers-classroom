import { useRef, useState } from "react";
import { hexToHsv, hsvToHex, normalizeHex } from "./InfiniteCanvas.logic";
import "./ColorPicker.css";

// A modern colour picker: saturation/value area, hue slider, hex field, and
// recent + pinned swatches. Every change applies live to the pen.
export default function ColorPicker({
    ref,
    value,
    resolved,
    recent,
    pinned,
    onApply,
    onTogglePin,
}) {
    const [hsv, setHsv] = useState(() => hexToHsv(resolved));
    const [hexDraft, setHexDraft] = useState(null);
    const areaRef = useRef(null);
    const hueRef = useRef(null);
    const dragRef = useRef(null);

    const currentHex = hsvToHex(hsv.h, hsv.s, hsv.v);
    const isPinned = pinned.includes(currentHex);

    const apply = (next) => {
        setHsv(next);
        onApply(hsvToHex(next.h, next.s, next.v));
    };

    const updateFromArea = (clientX, clientY) => {
        const rect = areaRef.current.getBoundingClientRect();
        apply({
            ...hsv,
            s: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
            v: 1 - Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
        });
    };

    const updateFromHue = (clientX) => {
        const rect = hueRef.current.getBoundingClientRect();
        apply({
            ...hsv,
            h:
                Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) *
                360,
        });
    };

    const startDrag = (kind) => (event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { kind, pointerId: event.pointerId };
        if (kind === "area") updateFromArea(event.clientX, event.clientY);
        else updateFromHue(event.clientX);
    };

    const moveDrag = (event) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (drag.kind === "area") updateFromArea(event.clientX, event.clientY);
        else updateFromHue(event.clientX);
    };

    const endDrag = (event) => {
        if (dragRef.current?.pointerId === event.pointerId) {
            dragRef.current = null;
        }
    };

    const commitHex = () => {
        const hex = normalizeHex(hexDraft ?? "");
        setHexDraft(null);
        if (!hex) return;
        setHsv(hexToHsv(hex));
        onApply(hex);
    };

    const pickSwatch = (hex) => {
        setHsv(hexToHsv(hex));
        onApply(hex);
    };

    return (
        <div
            className="color-picker"
            ref={ref}
            role="dialog"
            aria-label="Pen colour"
        >
            <div
                className="color-picker-area"
                ref={areaRef}
                style={{
                    background: `linear-gradient(to top, #000, rgba(0, 0, 0, 0)), linear-gradient(to right, #fff, ${hsvToHex(hsv.h, 1, 1)})`,
                }}
                onPointerDown={startDrag("area")}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
            >
                <span
                    className="color-picker-thumb"
                    style={{
                        left: `${hsv.s * 100}%`,
                        top: `${(1 - hsv.v) * 100}%`,
                        background: currentHex,
                    }}
                />
            </div>
            <div
                className="color-picker-hue"
                ref={hueRef}
                onPointerDown={startDrag("hue")}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
            >
                <span
                    className="color-picker-thumb"
                    style={{
                        left: `${(hsv.h / 360) * 100}%`,
                        background: hsvToHex(hsv.h, 1, 1),
                    }}
                />
            </div>
            <div className="color-picker-row">
                <span
                    className="color-picker-preview"
                    style={{ background: currentHex }}
                />
                <input
                    className="color-picker-hex"
                    value={hexDraft ?? currentHex}
                    onChange={(event) => setHexDraft(event.target.value)}
                    onFocus={(event) => {
                        setHexDraft(currentHex);
                        event.target.select();
                    }}
                    onBlur={commitHex}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            commitHex();
                            event.target.blur();
                        }
                        if (event.key === "Escape") {
                            setHexDraft(null);
                            event.target.blur();
                        }
                    }}
                    aria-label="Hex colour"
                    spellCheck="false"
                />
                <button
                    type="button"
                    className={`color-picker-pin${isPinned ? " active" : ""}`}
                    onClick={() => onTogglePin(currentHex)}
                    aria-pressed={isPinned}
                    title={isPinned ? "Unpin this colour" : "Pin this colour"}
                    aria-label={isPinned ? "Unpin colour" : "Pin colour"}
                >
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M12 17v5" />
                        <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
                    </svg>
                </button>
            </div>
            <button
                type="button"
                className={`color-picker-ink${value === null ? " active" : ""}`}
                onClick={() => onApply(null)}
                title="Use the theme ink colour"
            >
                Ink — follows light/dark
            </button>
            {recent.length > 0 && (
                <div className="color-picker-swatches">
                    <span className="color-picker-label">Recent</span>
                    <div className="color-picker-swatch-row">
                        {recent.map((hex) => (
                            <button
                                key={hex}
                                type="button"
                                className="color-picker-swatch"
                                style={{ background: hex }}
                                onClick={() => pickSwatch(hex)}
                                title={hex}
                                aria-label={`Use ${hex}`}
                            />
                        ))}
                    </div>
                </div>
            )}
            <div className="color-picker-swatches">
                <span className="color-picker-label">Pinned</span>
                {pinned.length === 0 ? (
                    <p className="color-picker-empty">
                        Pin a colour to keep it here.
                    </p>
                ) : (
                    <div className="color-picker-swatch-row">
                        {pinned.map((hex) => (
                            <button
                                key={hex}
                                type="button"
                                className="color-picker-swatch"
                                style={{ background: hex }}
                                onClick={() => pickSwatch(hex)}
                                title={hex}
                                aria-label={`Use ${hex}`}
                            />
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
