import { useCallback, useEffect, useRef, useState } from "react";
import {
    DEFAULT_SETTINGS,
    ERASER_RADIUS,
    GRID_SPACING,
    HISTORY_LIMIT,
    STORAGE_KEY,
    clampScale,
    createCanvasRecord,
    createId,
    deserializeBoards,
    erasePartialAlong,
    nextCanvasName,
    normalizeRect,
    pointInRect,
    screenToWorld,
    serializeBoards,
    snapWidgetPosition,
    strokeBounds,
    strokeNearSegment,
    strokesInRect,
    translateStrokes,
    zoomViewAt,
} from "./InfiniteCanvas.logic";
import "./InfiniteCanvas.css";
import ColorPicker from "./ColorPicker";
import WidgetFrame from "./widgets/WidgetFrame";
import DiceWidget from "./widgets/DiceWidget";
import CountdownWidget from "./widgets/CountdownWidget";
import DaysUntilWidget from "./widgets/DaysUntilWidget";
import CalendarWidget from "./widgets/CalendarWidget";
import { useCloudDocument } from "../../sync/useCloudDocument.js";
import CloudConflictDialog from "../../sync/CloudConflictDialog.jsx";

const GRID_OPTIONS = [
    { id: "none", label: "Blank" },
    { id: "lined", label: "Lined" },
    { id: "dotted", label: "Dotted" },
    { id: "square", label: "Grid" },
];

const TOOLS = [
    { id: "pen", label: "Pen", hint: "P" },
    { id: "eraser", label: "Eraser", hint: "E" },
    { id: "select", label: "Select", hint: "V" },
    { id: "hand", label: "Hand", hint: "H" },
];

const ERASER_MODES = [
    { id: "stroke", label: "Whole" },
    { id: "partial", label: "Partial" },
];

const WIDGET_SPECS = [
    { id: "dice", label: "Dice roller", width: 190, height: 240 },
    { id: "timer", label: "Countdown timer", width: 270, height: 250 },
    { id: "days", label: "Days until", width: 300, height: 190 },
    { id: "calendar", label: "Calendar", width: 340, height: 380 },
];

const MIN_PEN_WIDTH = 1;
const MAX_PEN_WIDTH = 24;
/** Widget alignment snap distance, in screen pixels. */
const SNAP_DISTANCE = 8;

const Icon = ({ size = 19, children }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
    >
        {children}
    </svg>
);

const PenIcon = () => (
    <Icon>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </Icon>
);

const EraserIcon = () => (
    <Icon>
        <path d="m7 21-4.3-4.3a1.9 1.9 0 0 1 0-2.7l9.6-9.6a1.9 1.9 0 0 1 2.7 0l5.3 5.3a1.9 1.9 0 0 1 0 2.7L14.5 20a1.9 1.9 0 0 1-1.3.6H7Z" />
        <path d="M22 21H7" />
        <path d="m5 11 9 9" />
    </Icon>
);

const SelectIcon = () => (
    <Icon>
        <rect x="4" y="4" width="16" height="16" rx="2" strokeDasharray="3.2 3" />
    </Icon>
);

const HandIcon = () => (
    <Icon>
        <path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" />
        <path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" />
        <path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" />
        <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
    </Icon>
);

const UndoIcon = () => (
    <Icon>
        <path d="M3 7v6h6" />
        <path d="M21 17a9 9 0 0 0-9-9a9 9 0 0 0-6 2.3L3 13" />
    </Icon>
);

const RedoIcon = () => (
    <Icon>
        <path d="M21 7v6h-6" />
        <path d="M3 17a9 9 0 0 1 9-9a9 9 0 0 1 6 2.3L21 13" />
    </Icon>
);

const TrashIcon = () => (
    <Icon>
        <path d="M3 6h18" />
        <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
        <path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </Icon>
);

const PlusIcon = ({ size = 19 }) => (
    <Icon size={size}>
        <path d="M12 5v14M5 12h14" />
    </Icon>
);

const MinusIcon = () => (
    <Icon>
        <path d="M5 12h14" />
    </Icon>
);

const FitIcon = () => (
    <Icon>
        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
        <path d="M16 3h3a2 2 0 0 1 2 2v3" />
        <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
    </Icon>
);

const CloseIcon = ({ size = 19 }) => (
    <Icon size={size}>
        <path d="M18 6 6 18M6 6l12 12" />
    </Icon>
);

const DiceIcon = () => (
    <Icon>
        <rect x="4" y="4" width="16" height="16" rx="4" />
        <circle cx="9" cy="9" r="1.1" fill="currentColor" />
        <circle cx="15" cy="15" r="1.1" fill="currentColor" />
        <circle cx="12" cy="12" r="1.1" fill="currentColor" />
    </Icon>
);

const TimerIcon = () => (
    <Icon>
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 2.5" />
        <path d="M9 2h6" />
    </Icon>
);

const DaysIcon = () => (
    <Icon>
        <path d="M5 22h14" />
        <path d="M5 2h14" />
        <path d="M17 22v-4.17a2 2 0 0 0-.59-1.42L12 12l-4.41 4.41A2 2 0 0 0 7 17.83V22" />
        <path d="M7 2v4.17a2 2 0 0 0 .59 1.42L12 12l4.41-4.41A2 2 0 0 0 17 6.17V2" />
    </Icon>
);

const CalendarIcon = () => (
    <Icon>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
    </Icon>
);

const WidgetsIcon = () => (
    <Icon>
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="8" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
        <path d="M17 13v8M13 17h8" />
    </Icon>
);

const WIDGET_ICONS = {
    dice: <DiceIcon />,
    timer: <TimerIcon />,
    days: <DaysIcon />,
    calendar: <CalendarIcon />,
};

// Canvas drawing happens outside CSS, so read the theme tokens directly and
// re-read them whenever the theme attribute changes.
function useCanvasColors() {
    const read = () => {
        const styles = getComputedStyle(document.documentElement);
        const get = (name, fallback) =>
            styles.getPropertyValue(name).trim() || fallback;
        return {
            grid: get("--canvas-grid", "#e0e0e0"),
            dot: get("--canvas-dot", "#c0c0c0"),
            stroke: get("--canvas-stroke", "#1a1c23"),
            accent: get("--accent", "#8b5cf6"),
        };
    };
    const [colors, setColors] = useState(read);

    useEffect(() => {
        const observer = new MutationObserver(() => setColors(read()));
        observer.observe(document.documentElement, {
            attributes: true,
            attributeFilter: ["data-theme"],
        });
        return () => observer.disconnect();
    }, []);

    return colors;
}

/** Saved boards and tool settings from a previous visit, or fresh defaults. */
const loadBoards = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const loaded = raw ? deserializeBoards(raw) : null;
        if (loaded) {
            return {
                boards: { canvases: loaded.canvases, activeId: loaded.activeId },
                settings: loaded.settings,
            };
        }
    } catch {
        // storage unavailable - start fresh
    }
    const record = createCanvasRecord("Canvas 1");
    return {
        boards: { canvases: [record], activeId: record.id },
        settings: { ...DEFAULT_SETTINGS },
    };
};

/** Strokes are smoothed polylines; a one-point stroke is a dot. */
const drawStrokePath = (ctx, stroke, dx, dy) => {
    const points = stroke.points;
    if (points.length === 1) {
        ctx.beginPath();
        ctx.arc(
            points[0].x + dx,
            points[0].y + dy,
            stroke.width / 2,
            0,
            Math.PI * 2,
        );
        ctx.fill();
        return;
    }
    ctx.beginPath();
    ctx.moveTo(points[0].x + dx, points[0].y + dy);
    if (points.length === 2) {
        ctx.lineTo(points[1].x + dx, points[1].y + dy);
    } else {
        for (let i = 1; i + 1 < points.length; i += 1) {
            const midX = (points[i].x + points[i + 1].x) / 2 + dx;
            const midY = (points[i].y + points[i + 1].y) / 2 + dy;
            ctx.quadraticCurveTo(
                points[i].x + dx,
                points[i].y + dy,
                midX,
                midY,
            );
        }
        const last = points[points.length - 1];
        ctx.lineTo(last.x + dx, last.y + dy);
    }
    ctx.stroke();
};

/** Grid lines/dots, generated for the visible world rectangle only. */
const drawGridLayer = (ctx, view, width, height, colors, style) => {
    const left = view.x;
    const top = view.y;
    const right = left + width / view.scale;
    const bottom = top + height / view.scale;
    const startX = Math.floor(left / GRID_SPACING) * GRID_SPACING;
    const startY = Math.floor(top / GRID_SPACING) * GRID_SPACING;
    if (style === "lined" || style === "square") {
        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 1 / view.scale;
        ctx.beginPath();
        for (let y = startY; y <= bottom; y += GRID_SPACING) {
            ctx.moveTo(left, y);
            ctx.lineTo(right, y);
        }
        if (style === "square") {
            for (let x = startX; x <= right; x += GRID_SPACING) {
                ctx.moveTo(x, top);
                ctx.lineTo(x, bottom);
            }
        }
        ctx.stroke();
        return;
    }
    ctx.fillStyle = colors.dot;
    const r = 1.4 / view.scale;
    for (let y = startY; y <= bottom; y += GRID_SPACING) {
        for (let x = startX; x <= right; x += GRID_SPACING) {
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
    }
};

export default function InfiniteCanvas() {
    const colors = useCanvasColors();
    const wrapRef = useRef(null);
    const canvasRef = useRef(null);
    const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
    const frameRef = useRef(0);
    const gestureRef = useRef(null);
    const pointersRef = useRef(new Map());
    const hoverRef = useRef(null);
    const zoomLabelRef = useRef("100%");
    const saveTimerRef = useRef(0);
    const keyboardRef = useRef({ down: null, up: null });
    const widgetsLayerRef = useRef(null);
    const widgetMenuButtonRef = useRef(null);
    const widgetMenuPopoverRef = useRef(null);
    const widgetGestureRef = useRef(null);
    const colourButtonRef = useRef(null);
    const colorPickerRef = useRef(null);
    const pickerWasOpenRef = useRef(false);
    const cloudPushRef = useRef(null);

    const [initial] = useState(loadBoards);
    const [boards, setBoards] = useState(initial.boards);
    const [tool, setTool] = useState(initial.settings.tool);
    const [penWidth, setPenWidth] = useState(initial.settings.penWidth);
    const [penColor, setPenColor] = useState(initial.settings.penColor);
    const [eraserMode, setEraserMode] = useState(initial.settings.eraserMode);
    const [recentColors, setRecentColors] = useState(
        initial.settings.recentColors,
    );
    const [pinnedColors, setPinnedColors] = useState(
        initial.settings.pinnedColors,
    );
    const [colorPickerOpen, setColorPickerOpen] = useState(false);
    const [selection, setSelection] = useState(null);
    const [zoomLabel, setZoomLabel] = useState("100%");
    const [zoomDraft, setZoomDraft] = useState(null);
    const [renamingId, setRenamingId] = useState(null);
    const [spaceHeld, setSpaceHeld] = useState(false);
    const [panning, setPanning] = useState(false);
    const [editingWidgetId, setEditingWidgetId] = useState(null);
    const [widgetMenuOpen, setWidgetMenuOpen] = useState(false);

    const activeCanvas =
        boards.canvases.find((canvas) => canvas.id === boards.activeId) ??
        boards.canvases[0];
    const strokes = activeCanvas.strokes;
    const widgets = activeCanvas.widgets;
    const selectionCount = selection ? selection.size : 0;

    // Working copy of the active view. Pan/zoom update this ref directly and
    // only sync back into the canvas record on switch or save, so gestures
    // never re-render React.
    const viewRef = useRef(null);
    if (viewRef.current === null) {
        viewRef.current = { ...activeCanvas.view };
    }

    // Latest values for the imperative renderer and the save timer.
    const drawStateRef = useRef(null);
    drawStateRef.current = {
        strokes,
        grid: activeCanvas.grid,
        selection,
        tool,
        colors,
    };
    const boardsRef = useRef(null);
    boardsRef.current = boards;
    const settingsRef = useRef(null);
    settingsRef.current = {
        tool,
        penWidth,
        penColor,
        eraserMode,
        recentColors,
        pinnedColors,
    };

    /** One rAF-batched repaint of the whole scene. */
    const scheduleDraw = useCallback(() => {
        if (frameRef.current) return;
        frameRef.current = window.requestAnimationFrame(() => {
            frameRef.current = 0;
            const canvas = canvasRef.current;
            if (!canvas) return;
            const { width, height, dpr } = sizeRef.current;
            if (!width || !height) return;
            const ctx = canvas.getContext("2d");
            const view = viewRef.current;
            const state = drawStateRef.current;
            const gesture = gestureRef.current;

            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const s = dpr * view.scale;
            ctx.setTransform(s, 0, 0, s, -view.x * s, -view.y * s);
            ctx.lineCap = "round";
            ctx.lineJoin = "round";

            const layer = widgetsLayerRef.current;
            if (layer) {
                layer.style.transform = `translate(${-view.x * view.scale}px, ${-view.y * view.scale}px) scale(${view.scale})`;
            }

            if (state.grid !== "none" && GRID_SPACING * view.scale >= 8) {
                drawGridLayer(ctx, view, width, height, state.colors, state.grid);
            }

            const moving = gesture && gesture.type === "move" ? gesture : null;
            const offsetOf = (stroke) =>
                moving && moving.ids.has(stroke.id)
                    ? { dx: moving.dx, dy: moving.dy }
                    : { dx: 0, dy: 0 };

            if (state.selection && state.selection.size > 0) {
                ctx.save();
                ctx.globalAlpha = 0.28;
                ctx.strokeStyle = state.colors.accent;
                ctx.fillStyle = state.colors.accent;
                for (const stroke of state.strokes) {
                    if (!state.selection.has(stroke.id)) continue;
                    const { dx, dy } = offsetOf(stroke);
                    ctx.lineWidth = stroke.width + 7 / view.scale;
                    drawStrokePath(ctx, stroke, dx, dy);
                }
                ctx.restore();
            }

            ctx.strokeStyle = state.colors.stroke;
            ctx.fillStyle = state.colors.stroke;
            for (const stroke of state.strokes) {
                const { dx, dy } = offsetOf(stroke);
                ctx.strokeStyle = stroke.color ?? state.colors.stroke;
                ctx.fillStyle = ctx.strokeStyle;
                ctx.lineWidth = stroke.width;
                drawStrokePath(ctx, stroke, dx, dy);
            }

            if (gesture && gesture.type === "draw") {
                ctx.strokeStyle = gesture.stroke.color ?? state.colors.stroke;
                ctx.fillStyle = ctx.strokeStyle;
                ctx.lineWidth = gesture.stroke.width;
                drawStrokePath(ctx, gesture.stroke, 0, 0);
            }

            if (gesture && gesture.type === "marquee") {
                const rect = normalizeRect(gesture.start, gesture.current);
                ctx.save();
                ctx.globalAlpha = 0.08;
                ctx.fillStyle = state.colors.accent;
                ctx.fillRect(
                    rect.minX,
                    rect.minY,
                    rect.maxX - rect.minX,
                    rect.maxY - rect.minY,
                );
                ctx.restore();
                ctx.save();
                ctx.strokeStyle = state.colors.accent;
                ctx.lineWidth = 1.5 / view.scale;
                ctx.setLineDash([6 / view.scale, 5 / view.scale]);
                ctx.strokeRect(
                    rect.minX,
                    rect.minY,
                    rect.maxX - rect.minX,
                    rect.maxY - rect.minY,
                );
                ctx.restore();
            } else if (state.selection && state.selection.size > 0) {
                const bounds = strokeBounds(
                    state.strokes.filter((stroke) =>
                        state.selection.has(stroke.id),
                    ),
                );
                if (bounds) {
                    const dx = moving ? moving.dx : 0;
                    const dy = moving ? moving.dy : 0;
                    ctx.save();
                    ctx.strokeStyle = state.colors.accent;
                    ctx.lineWidth = 1.5 / view.scale;
                    ctx.setLineDash([6 / view.scale, 5 / view.scale]);
                    ctx.strokeRect(
                        bounds.minX + dx,
                        bounds.minY + dy,
                        bounds.maxX - bounds.minX,
                        bounds.maxY - bounds.minY,
                    );
                    ctx.restore();
                }
            }

            if (state.tool === "eraser" && hoverRef.current) {
                const world = screenToWorld(
                    view,
                    hoverRef.current.x,
                    hoverRef.current.y,
                );
                ctx.save();
                ctx.globalAlpha = 0.5;
                ctx.strokeStyle = state.colors.stroke;
                ctx.lineWidth = 1.5 / view.scale;
                ctx.beginPath();
                ctx.arc(
                    world.x,
                    world.y,
                    ERASER_RADIUS / view.scale,
                    0,
                    Math.PI * 2,
                );
                ctx.stroke();
                ctx.restore();
            }

            const label = `${Math.round(view.scale * 100)}%`;
            if (label !== zoomLabelRef.current) {
                zoomLabelRef.current = label;
                setZoomLabel(label);
            }
        });
    }, []);

    // Debounced persist. The active canvas' working view is merged in here so
    // pan/zoom are saved without touching React state.
    const saveBoards = useCallback(() => {
        try {
            const current = boardsRef.current;
            const canvases = current.canvases.map((canvas) =>
                canvas.id === current.activeId
                    ? { ...canvas, view: viewRef.current }
                    : canvas,
            );
            const json = serializeBoards(
                canvases,
                current.activeId,
                settingsRef.current,
            );
            localStorage.setItem(STORAGE_KEY, json);
            cloudPushRef.current?.(json);
        } catch {
            // ignore storage failures (private mode, quota, ...)
        }
    }, []);

    const scheduleSave = useCallback(() => {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(saveBoards, 500);
    }, [saveBoards]);

    // Cloud sync for the whole board document (canvases + pen settings).
    const cloud = useCloudDocument("whiteboard", {
        getLocal: () => {
            try {
                return localStorage.getItem(STORAGE_KEY);
            } catch {
                return null;
            }
        },
        applyRemote: (json) => {
            const loaded = deserializeBoards(json);
            if (!loaded) return;
            const active =
                loaded.canvases.find(
                    (canvas) => canvas.id === loaded.activeId,
                ) ?? loaded.canvases[0];
            viewRef.current = { ...active.view };
            setBoards({
                canvases: loaded.canvases,
                activeId: loaded.activeId,
            });
            setTool(loaded.settings.tool);
            setPenWidth(loaded.settings.penWidth);
            setPenColor(loaded.settings.penColor);
            setEraserMode(loaded.settings.eraserMode);
            setRecentColors(loaded.settings.recentColors);
            setPinnedColors(loaded.settings.pinnedColors);
            setSelection(null);
            setEditingWidgetId(null);
            scheduleDraw();
        },
    });
    cloudPushRef.current = cloud.push;

    const updateActiveCanvas = (updater) => {
        setBoards((previous) => {
            const canvas = previous.canvases.find(
                (candidate) => candidate.id === previous.activeId,
            );
            const next = updater(canvas);
            if (next === canvas) return previous;
            return {
                ...previous,
                canvases: previous.canvases.map((candidate) =>
                    candidate.id === canvas.id ? next : candidate,
                ),
            };
        });
    };

    // Undo history stores a snapshot of the canvas contents (strokes and
    // widgets) taken before each committed change.
    const snapshotOf = (canvas) => ({
        strokes: canvas.strokes,
        widgets: canvas.widgets,
    });

    // Commits a canvas change, recording the "before" state as the undo step.
    const commitCanvas = (updater) => {
        updateActiveCanvas((canvas) => {
            const next = updater(canvas);
            if (next === canvas) return canvas;
            return {
                ...next,
                past: [...canvas.past, snapshotOf(canvas)].slice(
                    -HISTORY_LIMIT,
                ),
                future: [],
            };
        });
    };

    // Replaces the strokes via commitCanvas.
    const commitStrokes = (updater) => {
        commitCanvas((canvas) => {
            const strokes = updater(canvas.strokes);
            return strokes === canvas.strokes ? canvas : { ...canvas, strokes };
        });
    };

    // For gestures that edit the canvas live (the eraser, widget drags):
    // record the "before" snapshot once the gesture ends.
    const pushHistoryEntry = (before) => {
        updateActiveCanvas((canvas) => ({
            ...canvas,
            past: [...canvas.past, before].slice(-HISTORY_LIMIT),
            future: [],
        }));
    };

    const undo = () => {
        updateActiveCanvas((canvas) => {
            if (canvas.past.length === 0) return canvas;
            const entry = canvas.past[canvas.past.length - 1];
            return {
                ...canvas,
                strokes: entry.strokes,
                widgets: entry.widgets,
                past: canvas.past.slice(0, -1),
                future: [snapshotOf(canvas), ...canvas.future].slice(
                    0,
                    HISTORY_LIMIT,
                ),
            };
        });
        scheduleDraw();
    };

    const redo = () => {
        updateActiveCanvas((canvas) => {
            if (canvas.future.length === 0) return canvas;
            const entry = canvas.future[0];
            return {
                ...canvas,
                strokes: entry.strokes,
                widgets: entry.widgets,
                future: canvas.future.slice(1),
                past: [...canvas.past, snapshotOf(canvas)].slice(
                    -HISTORY_LIMIT,
                ),
            };
        });
        scheduleDraw();
    };

    const canvasPoint = (event) => {
        const rect = canvasRef.current.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    // The eraser deletes whole strokes; it tests the segment the pointer just
    // swept so fast strokes don't leave gaps.
    const eraseAlong = (from, to) => {
        const radius = ERASER_RADIUS / viewRef.current.scale;
        setBoards((previous) => {
            const canvas = previous.canvases.find(
                (candidate) => candidate.id === previous.activeId,
            );
            let kept;
            if (eraserMode === "partial") {
                kept = erasePartialAlong(canvas.strokes, from, to, radius);
                if (kept === canvas.strokes) return previous;
            } else {
                kept = canvas.strokes.filter(
                    (stroke) => !strokeNearSegment(stroke, from, to, radius),
                );
                if (kept.length === canvas.strokes.length) return previous;
            }
            return {
                ...previous,
                canvases: previous.canvases.map((candidate) =>
                    candidate.id === canvas.id
                        ? { ...candidate, strokes: kept }
                        : candidate,
                ),
            };
        });
        scheduleDraw();
    };

    const startPinch = () => {
        const entries = [...pointersRef.current.entries()].slice(0, 2);
        if (entries.length < 2) return;
        const current = gestureRef.current;
        if (current && current.type === "erase") {
            const canvas = boardsRef.current.canvases.find(
                (candidate) => candidate.id === boardsRef.current.activeId,
            );
            if (canvas && canvas.strokes !== current.before.strokes) {
                pushHistoryEntry(current.before);
            }
        }
        const a = entries[0][1];
        const b = entries[1][1];
        gestureRef.current = {
            type: "pinch",
            ids: [entries[0][0], entries[1][0]],
            startDist: Math.hypot(b.x - a.x, b.y - a.y) || 1,
            startMid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
            startView: viewRef.current,
        };
        setPanning(true);
    };

    const updatePinch = () => {
        const gesture = gestureRef.current;
        const a = pointersRef.current.get(gesture.ids[0]);
        const b = pointersRef.current.get(gesture.ids[1]);
        if (!a || !b) return;
        const dist = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const scale = clampScale(
            gesture.startView.scale * (dist / gesture.startDist),
        );
        const anchor = screenToWorld(
            gesture.startView,
            gesture.startMid.x,
            gesture.startMid.y,
        );
        viewRef.current = {
            x: anchor.x - mid.x / scale,
            y: anchor.y - mid.y / scale,
            scale,
        };
    };

    const handlePointerDown = (event) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const screen = canvasPoint(event);
        canvas.setPointerCapture(event.pointerId);
        pointersRef.current.set(event.pointerId, screen);

        if (pointersRef.current.size === 2) {
            startPinch();
            return;
        }
        if (pointersRef.current.size > 2) return;

        if (
            event.button === 1 ||
            event.button === 2 ||
            tool === "hand" ||
            spaceHeld
        ) {
            gestureRef.current = {
                type: "pan",
                pointerId: event.pointerId,
                lastX: screen.x,
                lastY: screen.y,
            };
            setPanning(true);
            return;
        }

        const world = screenToWorld(viewRef.current, screen.x, screen.y);

        if (tool === "pen") {
            gestureRef.current = {
                type: "draw",
                pointerId: event.pointerId,
                stroke: {
                    id: createId(),
                    width: penWidth,
                    color: penColor,
                    points: [world],
                },
            };
        } else if (tool === "eraser") {
            gestureRef.current = {
                type: "erase",
                pointerId: event.pointerId,
                prev: world,
                before: snapshotOf(activeCanvas),
            };
            eraseAlong(world, world);
        } else if (tool === "select") {
            const selectedBounds =
                selection && selection.size > 0
                    ? strokeBounds(
                          strokes.filter((stroke) => selection.has(stroke.id)),
                      )
                    : null;
            if (selectedBounds && pointInRect(world, selectedBounds)) {
                gestureRef.current = {
                    type: "move",
                    pointerId: event.pointerId,
                    start: world,
                    dx: 0,
                    dy: 0,
                    ids: selection,
                };
            } else {
                if (selection) setSelection(null);
                gestureRef.current = {
                    type: "marquee",
                    pointerId: event.pointerId,
                    start: world,
                    current: world,
                };
            }
        }
        scheduleDraw();
    };

    const handlePointerMove = (event) => {
        const screen = canvasPoint(event);
        hoverRef.current = screen;
        if (pointersRef.current.has(event.pointerId)) {
            pointersRef.current.set(event.pointerId, screen);
        }
        const gesture = gestureRef.current;
        if (!gesture) {
            if (tool === "eraser") scheduleDraw();
            return;
        }
        if (gesture.type === "pinch") {
            updatePinch();
            scheduleDraw();
            return;
        }
        if (gesture.pointerId !== event.pointerId) return;

        if (gesture.type === "pan") {
            const dx = screen.x - gesture.lastX;
            const dy = screen.y - gesture.lastY;
            gesture.lastX = screen.x;
            gesture.lastY = screen.y;
            const view = viewRef.current;
            viewRef.current = {
                ...view,
                x: view.x - dx / view.scale,
                y: view.y - dy / view.scale,
            };
            scheduleDraw();
            return;
        }

        const world = screenToWorld(viewRef.current, screen.x, screen.y);

        if (gesture.type === "draw") {
            const rect = canvasRef.current.getBoundingClientRect();
            const samples = event.getCoalescedEvents
                ? event.getCoalescedEvents()
                : [event];
            const minStep = 1.2 / viewRef.current.scale;
            for (const sample of samples) {
                const point = screenToWorld(
                    viewRef.current,
                    sample.clientX - rect.left,
                    sample.clientY - rect.top,
                );
                const last =
                    gesture.stroke.points[gesture.stroke.points.length - 1];
                if (
                    Math.hypot(point.x - last.x, point.y - last.y) >= minStep
                ) {
                    gesture.stroke.points.push(point);
                }
            }
            scheduleDraw();
        } else if (gesture.type === "erase") {
            eraseAlong(gesture.prev, world);
            gesture.prev = world;
        } else if (gesture.type === "marquee") {
            gesture.current = world;
            scheduleDraw();
        } else if (gesture.type === "move") {
            gesture.dx = world.x - gesture.start.x;
            gesture.dy = world.y - gesture.start.y;
            scheduleDraw();
        }
    };

    const handlePointerUp = (event) => {
        pointersRef.current.delete(event.pointerId);
        const gesture = gestureRef.current;
        if (!gesture) return;

        if (gesture.type === "pinch") {
            if (pointersRef.current.size < 2) {
                gestureRef.current = null;
                setPanning(false);
                scheduleSave();
                scheduleDraw();
            }
            return;
        }
        if (gesture.pointerId !== event.pointerId) return;
        gestureRef.current = null;

        if (gesture.type === "pan") {
            setPanning(false);
            scheduleSave();
        } else if (gesture.type === "draw") {
            commitStrokes((current) => [...current, gesture.stroke]);
        } else if (gesture.type === "erase") {
            const canvas = boardsRef.current.canvases.find(
                (candidate) => candidate.id === boardsRef.current.activeId,
            );
            if (canvas && canvas.strokes !== gesture.before.strokes) {
                pushHistoryEntry(gesture.before);
            }
        } else if (gesture.type === "marquee") {
            const rect = normalizeRect(gesture.start, gesture.current);
            const rectWidth = (rect.maxX - rect.minX) * viewRef.current.scale;
            const rectHeight = (rect.maxY - rect.minY) * viewRef.current.scale;
            if (rectWidth < 4 && rectHeight < 4) {
                setSelection(null);
            } else {
                const ids = strokesInRect(strokes, rect);
                setSelection(ids.size > 0 ? ids : null);
            }
        } else if (gesture.type === "move") {
            if (gesture.dx !== 0 || gesture.dy !== 0) {
                const { dx, dy, ids } = gesture;
                commitStrokes((current) =>
                    translateStrokes(current, ids, dx, dy),
                );
            }
        }
        scheduleDraw();
    };

    const handlePointerLeave = () => {
        hoverRef.current = null;
        scheduleDraw();
    };

    const zoomBy = (factor) => {
        const { width, height } = sizeRef.current;
        viewRef.current = zoomViewAt(
            viewRef.current,
            width / 2,
            height / 2,
            factor,
        );
        scheduleDraw();
        scheduleSave();
    };

    const zoomTo = (targetScale) => {
        const { width, height } = sizeRef.current;
        const current = viewRef.current.scale;
        if (!width || !current) return;
        viewRef.current = zoomViewAt(
            viewRef.current,
            width / 2,
            height / 2,
            clampScale(targetScale) / current,
        );
        scheduleDraw();
        scheduleSave();
    };

    const commitZoomDraft = () => {
        const draft = zoomDraft;
        setZoomDraft(null);
        if (draft === null) return;
        const value = Number.parseFloat(String(draft).replace("%", ""));
        if (Number.isFinite(value) && value > 0) zoomTo(value / 100);
    };

    const fitView = () => {
        const { width, height } = sizeRef.current;
        if (!width || !height) return;
        const bounds = strokeBounds(strokes);
        if (!bounds) {
            viewRef.current = { x: -width / 2, y: -height / 2, scale: 1 };
        } else {
            const padding = 60;
            const scale = clampScale(
                Math.min(
                    (width - padding * 2) /
                        Math.max(bounds.maxX - bounds.minX, 1),
                    (height - padding * 2) /
                        Math.max(bounds.maxY - bounds.minY, 1),
                ),
            );
            viewRef.current = {
                x: (bounds.minX + bounds.maxX) / 2 - width / (2 * scale),
                y: (bounds.minY + bounds.maxY) / 2 - height / (2 * scale),
                scale,
            };
        }
        scheduleDraw();
        scheduleSave();
    };

    // ---------- Widgets ----------

    const addWidget = (type) => {
        const spec = WIDGET_SPECS.find((entry) => entry.id === type);
        if (!spec) return;
        const { width, height } = sizeRef.current;
        const centre = screenToWorld(viewRef.current, width / 2, height / 2);
        const widget = {
            id: createId(),
            type,
            x: centre.x - spec.width / 2,
            y: centre.y - spec.height / 2,
            width: spec.width,
            height: spec.height,
            config: {},
        };
        commitCanvas((canvas) => ({
            ...canvas,
            widgets: [...canvas.widgets, widget],
        }));
        setEditingWidgetId(widget.id);
        setWidgetMenuOpen(false);
    };

    const deleteWidget = (id) => {
        commitCanvas((canvas) => ({
            ...canvas,
            widgets: canvas.widgets.filter((widget) => widget.id !== id),
        }));
        setEditingWidgetId((current) => (current === id ? null : current));
    };

    const raiseWidget = (id) => {
        updateActiveCanvas((canvas) => {
            const index = canvas.widgets.findIndex(
                (widget) => widget.id === id,
            );
            if (index === -1 || index === canvas.widgets.length - 1) {
                return canvas;
            }
            const widgets = [...canvas.widgets];
            const [widget] = widgets.splice(index, 1);
            widgets.push(widget);
            return { ...canvas, widgets };
        });
    };

    // Snaps the dragged widget's edges/centres to other widgets when close.
    const moveWidget = (id, x, y) => {
        updateActiveCanvas((canvas) => {
            const widget = canvas.widgets.find((entry) => entry.id === id);
            if (!widget) return canvas;
            const others = canvas.widgets.filter((entry) => entry.id !== id);
            const snapped = snapWidgetPosition(
                { x, y, width: widget.width, height: widget.height },
                others,
                SNAP_DISTANCE / viewRef.current.scale,
            );
            return {
                ...canvas,
                widgets: canvas.widgets.map((entry) =>
                    entry.id === id
                        ? { ...entry, x: snapped.x, y: snapped.y }
                        : entry,
                ),
            };
        });
    };

    const resizeWidget = (id, dw, dh) => {
        updateActiveCanvas((canvas) => ({
            ...canvas,
            widgets: canvas.widgets.map((widget) =>
                widget.id === id
                    ? {
                          ...widget,
                          width: Math.max(140, widget.width + dw),
                          height: Math.max(110, widget.height + dh),
                      }
                    : widget,
            ),
        }));
    };

    const updateWidgetConfig = (id, config) => {
        commitCanvas((canvas) => ({
            ...canvas,
            widgets: canvas.widgets.map((widget) =>
                widget.id === id
                    ? { ...widget, config: { ...widget.config, ...config } }
                    : widget,
            ),
        }));
    };

    const beginWidgetGesture = () => {
        widgetGestureRef.current = snapshotOf(activeCanvas);
    };

    const endWidgetGesture = () => {
        const before = widgetGestureRef.current;
        widgetGestureRef.current = null;
        if (!before) return;
        const canvas = boardsRef.current.canvases.find(
            (candidate) => candidate.id === boardsRef.current.activeId,
        );
        if (canvas && canvas.widgets !== before.widgets) {
            pushHistoryEntry(before);
        }
    };

    const toggleWidgetEdit = (id) => {
        setEditingWidgetId((current) => (current === id ? null : id));
    };

    const chooseTool = (next) => {
        setTool(next);
        if (next !== "select") setSelection(null);
    };

    // Applies a pen colour live (null = theme ink). Recent colours are only
    // recorded when the picker closes, not on every drag of the wheel.
    const applyColor = (hex) => {
        setPenColor(hex);
    };

    const togglePinnedColor = (hex) => {
        setPinnedColors((previous) =>
            previous.includes(hex)
                ? previous.filter((entry) => entry !== hex)
                : [hex, ...previous].slice(0, 12),
        );
    };

    const switchCanvas = (id) => {
        if (id === boards.activeId) return;
        const target = boards.canvases.find((canvas) => canvas.id === id);
        if (!target) return;
        const outgoingView = viewRef.current;
        viewRef.current = { ...target.view };
        setBoards((previous) => ({
            ...previous,
            activeId: id,
            canvases: previous.canvases.map((canvas) =>
                canvas.id === previous.activeId
                    ? { ...canvas, view: outgoingView }
                    : canvas,
            ),
        }));
        setSelection(null);
        setRenamingId(null);
        scheduleDraw();
    };

    const addCanvas = () => {
        const record = createCanvasRecord(
            nextCanvasName(boards.canvases),
            sizeRef.current,
        );
        const outgoingView = viewRef.current;
        viewRef.current = { ...record.view };
        setBoards((previous) => ({
            canvases: [
                ...previous.canvases.map((canvas) =>
                    canvas.id === previous.activeId
                        ? { ...canvas, view: outgoingView }
                        : canvas,
                ),
                record,
            ],
            activeId: record.id,
        }));
        setSelection(null);
        setRenamingId(null);
        scheduleDraw();
    };

    const closeCanvas = (id) => {
        const index = boards.canvases.findIndex((canvas) => canvas.id === id);
        const target = boards.canvases[index];
        if (!target) return;
        if (
            target.strokes.length > 0 &&
            !window.confirm(`Delete "${target.name}" and its drawing?`)
        ) {
            return;
        }
        const remaining = boards.canvases.filter((canvas) => canvas.id !== id);
        let next;
        if (remaining.length === 0) {
            const record = createCanvasRecord("Canvas 1", sizeRef.current);
            viewRef.current = { ...record.view };
            next = { canvases: [record], activeId: record.id };
        } else if (boards.activeId === id) {
            const neighbour = remaining[Math.max(0, index - 1)];
            viewRef.current = { ...neighbour.view };
            next = { canvases: remaining, activeId: neighbour.id };
        } else {
            const outgoingView = viewRef.current;
            next = {
                canvases: remaining.map((canvas) =>
                    canvas.id === boards.activeId
                        ? { ...canvas, view: outgoingView }
                        : canvas,
                ),
                activeId: boards.activeId,
            };
        }
        setBoards(next);
        setSelection(null);
        setRenamingId(null);
        scheduleDraw();
    };

    const commitRename = (id, value) => {
        const name = value.trim();
        setRenamingId(null);
        if (!name) return;
        setBoards((previous) => ({
            ...previous,
            canvases: previous.canvases.map((canvas) =>
                canvas.id === id && canvas.name !== name
                    ? { ...canvas, name }
                    : canvas,
            ),
        }));
    };

    const setGrid = (grid) => {
        updateActiveCanvas((canvas) =>
            canvas.grid === grid ? canvas : { ...canvas, grid },
        );
        scheduleDraw();
    };

    const clearCanvas = () => {
        if (strokes.length === 0) return;
        commitStrokes(() => []);
        setSelection(null);
    };

    const deleteSelection = () => {
        if (!selection || selection.size === 0) return;
        commitStrokes((current) =>
            current.filter((stroke) => !selection.has(stroke.id)),
        );
        setSelection(null);
    };

    const handleKeyDown = (event) => {
        const target = event.target;
        if (
            target instanceof HTMLElement &&
            (target.tagName === "INPUT" ||
                target.tagName === "TEXTAREA" ||
                target.isContentEditable)
        ) {
            return;
        }
        const mod = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();
        if (event.code === "Space") {
            if (!event.repeat) setSpaceHeld(true);
            event.preventDefault();
            return;
        }
        if (mod && key === "z") {
            event.preventDefault();
            if (event.shiftKey) redo();
            else undo();
            return;
        }
        if (mod && key === "y") {
            event.preventDefault();
            redo();
            return;
        }
        if (key === "delete" || key === "backspace") {
            if (selection && selection.size > 0) {
                event.preventDefault();
                deleteSelection();
            }
            return;
        }
        if (key === "escape") {
            gestureRef.current = null;
            setSelection(null);
            setEditingWidgetId(null);
            setWidgetMenuOpen(false);
            setColorPickerOpen(false);
            scheduleDraw();
            return;
        }
        if (key === "p" || key === "1") chooseTool("pen");
        else if (key === "e" || key === "2") chooseTool("eraser");
        else if (key === "v" || key === "3") chooseTool("select");
        else if (key === "h" || key === "4") chooseTool("hand");
        else if (key === "=" || key === "+") zoomBy(1.25);
        else if (key === "-") zoomBy(0.8);
        else if (key === "0") fitView();
    };

    const handleKeyUp = (event) => {
        if (event.code === "Space") setSpaceHeld(false);
    };

    // Keyboard listeners are bound once; the ref always holds this render's
    // handlers so shortcuts see current state.
    useEffect(() => {
        keyboardRef.current = { down: handleKeyDown, up: handleKeyUp };
    });

    useEffect(() => {
        const down = (event) => keyboardRef.current.down?.(event);
        const up = (event) => keyboardRef.current.up?.(event);
        window.addEventListener("keydown", down);
        window.addEventListener("keyup", up);
        return () => {
            window.removeEventListener("keydown", down);
            window.removeEventListener("keyup", up);
        };
    }, []);

    useEffect(() => {
        scheduleSave();
    }, [boards, scheduleSave]);

    // Flush pending saves when the page is hidden or closed.
    useEffect(() => {
        const onHide = () => saveBoards();
        window.addEventListener("pagehide", onHide);
        return () => {
            window.removeEventListener("pagehide", onHide);
            window.clearTimeout(saveTimerRef.current);
        };
    }, [saveBoards]);

    // Repaint whenever anything the renderer reads changes.
    useEffect(() => {
        scheduleDraw();
    }, [strokes, activeCanvas.grid, selection, tool, colors, scheduleDraw]);

    // Tool settings persist like the boards do.
    useEffect(() => {
        scheduleSave();
    }, [
        tool,
        penWidth,
        penColor,
        eraserMode,
        recentColors,
        pinnedColors,
        scheduleSave,
    ]);

    // Record the final colour in "Recent" once the picker closes again.
    useEffect(() => {
        if (colorPickerOpen) {
            pickerWasOpenRef.current = true;
            return;
        }
        if (!pickerWasOpenRef.current) return;
        pickerWasOpenRef.current = false;
        if (!penColor) return;
        setRecentColors((previous) =>
            [penColor, ...previous.filter((entry) => entry !== penColor)].slice(
                0,
                12,
            ),
        );
    }, [colorPickerOpen, penColor]);

    // Close the popovers when clicking anywhere outside them.
    useEffect(() => {
        if (!widgetMenuOpen && !colorPickerOpen) return undefined;
        const onPointerDown = (event) => {
            const target = event.target;
            if (widgetMenuButtonRef.current?.contains(target)) return;
            if (widgetMenuPopoverRef.current?.contains(target)) return;
            if (colourButtonRef.current?.contains(target)) return;
            if (colorPickerRef.current?.contains(target)) return;
            setWidgetMenuOpen(false);
            setColorPickerOpen(false);
        };
        window.addEventListener("pointerdown", onPointerDown);
        return () => window.removeEventListener("pointerdown", onPointerDown);
    }, [widgetMenuOpen, colorPickerOpen]);

    // Drop selected ids that no longer exist (undo, erase, delete, switch).
    useEffect(() => {
        setSelection((previous) => {
            if (!previous || previous.size === 0) return previous;
            const ids = new Set(strokes.map((stroke) => stroke.id));
            const next = new Set();
            let dropped = false;
            for (const id of previous) {
                if (ids.has(id)) next.add(id);
                else dropped = true;
            }
            if (!dropped) return previous;
            return next.size > 0 ? next : null;
        });
    }, [strokes]);

    // Size the canvas to its wrapper, device pixels included.
    useEffect(() => {
        const wrapper = wrapRef.current;
        const canvas = canvasRef.current;
        if (!wrapper || !canvas) return undefined;
        const resize = () => {
            const dpr = window.devicePixelRatio || 1;
            const width = wrapper.clientWidth;
            const height = wrapper.clientHeight;
            sizeRef.current = { width, height, dpr };
            canvas.width = Math.max(1, Math.round(width * dpr));
            canvas.height = Math.max(1, Math.round(height * dpr));
            scheduleDraw();
        };
        resize();
        const observer = new ResizeObserver(resize);
        observer.observe(wrapper);
        return () => observer.disconnect();
    }, [scheduleDraw]);

    // Wheel must be non-passive so ctrl+wheel (trackpad pinch) can zoom the
    // board instead of the browser page.
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return undefined;
        const onWheel = (event) => {
            event.preventDefault();
            const rect = canvas.getBoundingClientRect();
            const sx = event.clientX - rect.left;
            const sy = event.clientY - rect.top;
            if (event.shiftKey && !event.ctrlKey && !event.metaKey) {
                const view = viewRef.current;
                const delta = event.deltaY || event.deltaX;
                viewRef.current = { ...view, x: view.x + delta / view.scale };
            } else {
                const factor = Math.min(
                    1.5,
                    Math.max(0.6, Math.exp(-event.deltaY * 0.0018)),
                );
                viewRef.current = zoomViewAt(viewRef.current, sx, sy, factor);
            }
            scheduleDraw();
            scheduleSave();
        };
        canvas.addEventListener("wheel", onWheel, { passive: false });
        return () => canvas.removeEventListener("wheel", onWheel);
    }, [scheduleDraw, scheduleSave]);

    const cursorTool = spaceHeld && tool !== "hand" ? "hand" : tool;
    const canvasClassName = `whiteboard-canvas tool-${cursorTool}${
        panning ? " panning" : ""
    }`;

    return (
        <div className="whiteboard" ref={wrapRef}>
            <canvas
                ref={canvasRef}
                className={canvasClassName}
                aria-label={`Whiteboard: ${activeCanvas.name}`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerLeave}
                onContextMenu={(event) => event.preventDefault()}
            />

            <div className="whiteboard-widgets" ref={widgetsLayerRef}>
                {widgets.map((widget) => (
                    <WidgetFrame
                        key={widget.id}
                        widget={widget}
                        editing={editingWidgetId === widget.id}
                        getScale={() => viewRef.current.scale}
                        onToggleEdit={() => toggleWidgetEdit(widget.id)}
                        onDelete={() => deleteWidget(widget.id)}
                        onRaise={() => raiseWidget(widget.id)}
                        onGestureStart={beginWidgetGesture}
                        onGestureEnd={endWidgetGesture}
                        onMoveTo={(x, y) => moveWidget(widget.id, x, y)}
                        onResize={(dw, dh) => resizeWidget(widget.id, dw, dh)}
                    >
                        {widget.type === "dice" && (
                            <DiceWidget
                                config={widget.config}
                                onConfig={(config) =>
                                    updateWidgetConfig(widget.id, config)
                                }
                            />
                        )}
                        {widget.type === "timer" && <CountdownWidget />}
                        {widget.type === "days" && (
                            <DaysUntilWidget
                                config={widget.config}
                                onConfig={(config) =>
                                    updateWidgetConfig(widget.id, config)
                                }
                            />
                        )}
                        {widget.type === "calendar" && <CalendarWidget />}
                    </WidgetFrame>
                ))}
            </div>

            <div className="whiteboard-tabs">
                <div
                    className="whiteboard-tab-list"
                    role="tablist"
                    aria-label="Canvases"
                >
                    {boards.canvases.map((canvas) => {
                        const isActive = canvas.id === boards.activeId;
                        return (
                            <div
                                key={canvas.id}
                                className={`whiteboard-tab${
                                    isActive ? " active" : ""
                                }`}
                            >
                                {renamingId === canvas.id ? (
                                    <input
                                        className="whiteboard-tab-rename"
                                        defaultValue={canvas.name}
                                        autoFocus
                                        aria-label="Canvas name"
                                        onFocus={(event) =>
                                            event.target.select()
                                        }
                                        onClick={(event) =>
                                            event.stopPropagation()
                                        }
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") {
                                                commitRename(
                                                    canvas.id,
                                                    event.target.value,
                                                );
                                            }
                                            if (event.key === "Escape") {
                                                setRenamingId(null);
                                            }
                                        }}
                                        onBlur={(event) =>
                                            commitRename(
                                                canvas.id,
                                                event.target.value,
                                            )
                                        }
                                    />
                                ) : (
                                    <button
                                        type="button"
                                        className="whiteboard-tab-name"
                                        role="tab"
                                        aria-selected={isActive}
                                        title="Double-click to rename"
                                        onClick={() => switchCanvas(canvas.id)}
                                        onDoubleClick={() =>
                                            setRenamingId(canvas.id)
                                        }
                                    >
                                        {canvas.name}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    className="whiteboard-tab-close"
                                    onClick={() => closeCanvas(canvas.id)}
                                    aria-label={`Delete ${canvas.name}`}
                                    title="Delete this canvas"
                                >
                                    <CloseIcon size={13} />
                                </button>
                            </div>
                        );
                    })}
                </div>
                <button
                    type="button"
                    className="whiteboard-tab-add"
                    onClick={addCanvas}
                    aria-label="New canvas"
                    title="New canvas (keeps this one)"
                >
                    <PlusIcon size={16} />
                </button>
            </div>

            {selectionCount > 0 && (
                <div className="whiteboard-selection-bar" role="status">
                    <span>
                        {selectionCount} stroke
                        {selectionCount === 1 ? "" : "s"} selected
                    </span>
                    <button
                        type="button"
                        className="whiteboard-btn danger"
                        onClick={deleteSelection}
                        aria-label="Delete selection"
                        title="Delete (Del)"
                    >
                        <TrashIcon />
                    </button>
                    <button
                        type="button"
                        className="whiteboard-btn"
                        onClick={() => setSelection(null)}
                        aria-label="Clear selection"
                        title="Clear selection (Esc)"
                    >
                        <CloseIcon />
                    </button>
                </div>
            )}

            {strokes.length === 0 && (
                <p className="whiteboard-hint">
                    Draw with the pen — scroll to zoom, hold Space to pan.
                </p>
            )}

            <div
                className="whiteboard-toolbar"
                role="toolbar"
                aria-label="Whiteboard tools"
            >
                {TOOLS.map((entry) => (
                    <button
                        key={entry.id}
                        type="button"
                        className={`whiteboard-btn${
                            tool === entry.id ? " active" : ""
                        }`}
                        onClick={() => chooseTool(entry.id)}
                        aria-pressed={tool === entry.id}
                        aria-label={entry.label}
                        title={`${entry.label} (${entry.hint})`}
                    >
                        {entry.id === "pen" && <PenIcon />}
                        {entry.id === "eraser" && <EraserIcon />}
                        {entry.id === "select" && <SelectIcon />}
                        {entry.id === "hand" && <HandIcon />}
                    </button>
                ))}

                {tool === "pen" && (
                    <>
                        <div className="whiteboard-divider" />
                        <div className="whiteboard-slider-wrap">
                            <input
                                type="range"
                                className="whiteboard-slider"
                                min={MIN_PEN_WIDTH}
                                max={MAX_PEN_WIDTH}
                                step="1"
                                value={penWidth}
                                onChange={(event) =>
                                    setPenWidth(Number(event.target.value))
                                }
                                aria-label="Pen size"
                                title={`Pen size: ${penWidth}`}
                            />
                            <span
                                className="whiteboard-pen-preview"
                                style={{
                                    width: Math.min(26, Math.max(6, penWidth)),
                                    height: Math.min(26, Math.max(6, penWidth)),
                                    background: penColor ?? colors.stroke,
                                }}
                                aria-hidden="true"
                            />
                        </div>
                        <button
                            type="button"
                            ref={colourButtonRef}
                            className={`whiteboard-colour-btn${
                                colorPickerOpen ? " active" : ""
                            }`}
                            onClick={() => {
                                setColorPickerOpen((value) => !value);
                                setWidgetMenuOpen(false);
                            }}
                            aria-expanded={colorPickerOpen}
                            aria-label="Pen colour"
                            title="Pen colour"
                        >
                            <span
                                style={{
                                    background: penColor ?? colors.stroke,
                                }}
                            />
                        </button>
                    </>
                )}

                {tool === "eraser" && (
                    <>
                        <div className="whiteboard-divider" />
                        <div
                            className="whiteboard-segments"
                            role="group"
                            aria-label="Eraser type"
                        >
                            {ERASER_MODES.map((entry) => (
                                <button
                                    key={entry.id}
                                    type="button"
                                    className={`whiteboard-segment${
                                        eraserMode === entry.id ? " active" : ""
                                    }`}
                                    onClick={() => setEraserMode(entry.id)}
                                    aria-pressed={eraserMode === entry.id}
                                    title={
                                        entry.id === "stroke"
                                            ? "Erase whole strokes"
                                            : "Rub out just the part you touch"
                                    }
                                >
                                    {entry.label}
                                </button>
                            ))}
                        </div>
                    </>
                )}

                <div className="whiteboard-divider" />

                <div
                    className="whiteboard-segments"
                    role="group"
                    aria-label="Grid style"
                >
                    {GRID_OPTIONS.map((option) => (
                        <button
                            key={option.id}
                            type="button"
                            className={`whiteboard-segment${
                                activeCanvas.grid === option.id ? " active" : ""
                            }`}
                            onClick={() => setGrid(option.id)}
                            aria-pressed={activeCanvas.grid === option.id}
                            title={`${option.label} grid`}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                <div className="whiteboard-divider" />

                <button
                    type="button"
                    ref={widgetMenuButtonRef}
                    className={`whiteboard-btn${
                        widgetMenuOpen ? " active" : ""
                    }`}
                    onClick={() => {
                        setWidgetMenuOpen((value) => !value);
                        setColorPickerOpen(false);
                    }}
                    aria-expanded={widgetMenuOpen}
                    aria-label="Add widget"
                    title="Add widget"
                >
                    <WidgetsIcon />
                </button>

                <div className="whiteboard-divider" />

                <button
                    type="button"
                    className="whiteboard-btn"
                    onClick={undo}
                    disabled={activeCanvas.past.length === 0}
                    aria-label="Undo"
                    title="Undo (Ctrl+Z)"
                >
                    <UndoIcon />
                </button>
                <button
                    type="button"
                    className="whiteboard-btn"
                    onClick={redo}
                    disabled={activeCanvas.future.length === 0}
                    aria-label="Redo"
                    title="Redo (Ctrl+Shift+Z)"
                >
                    <RedoIcon />
                </button>

                <div className="whiteboard-divider" />

                <button
                    type="button"
                    className="whiteboard-btn"
                    onClick={() => zoomBy(0.8)}
                    aria-label="Zoom out"
                    title="Zoom out (-)"
                >
                    <MinusIcon />
                </button>
                <input
                    className="whiteboard-zoom-input"
                    value={zoomDraft ?? zoomLabel}
                    onChange={(event) => setZoomDraft(event.target.value)}
                    onFocus={(event) => {
                        setZoomDraft(zoomLabel);
                        event.target.select();
                    }}
                    onBlur={commitZoomDraft}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            commitZoomDraft();
                            event.target.blur();
                        }
                        if (event.key === "Escape") {
                            setZoomDraft(null);
                            event.target.blur();
                        }
                    }}
                    aria-label="Zoom level"
                    title="Type a zoom level"
                />
                <button
                    type="button"
                    className="whiteboard-btn"
                    onClick={() => zoomBy(1.25)}
                    aria-label="Zoom in"
                    title="Zoom in (+)"
                >
                    <PlusIcon />
                </button>
                <button
                    type="button"
                    className="whiteboard-btn"
                    onClick={fitView}
                    aria-label="Fit drawing"
                    title="Fit to drawing (0)"
                >
                    <FitIcon />
                </button>

                <div className="whiteboard-divider" />

                <button
                    type="button"
                    className="whiteboard-btn danger"
                    onClick={clearCanvas}
                    aria-label="Clear this canvas"
                    title="Clear this canvas (undoable)"
                >
                    <TrashIcon />
                </button>
            </div>

            {widgetMenuOpen && (
                <div
                    className="whiteboard-popover"
                    ref={widgetMenuPopoverRef}
                    role="menu"
                    aria-label="Add a widget"
                >
                    <p className="whiteboard-popover-title">Add a widget</p>
                    {WIDGET_SPECS.map((spec) => (
                        <button
                            key={spec.id}
                            type="button"
                            className="whiteboard-popover-item"
                            role="menuitem"
                            onClick={() => addWidget(spec.id)}
                        >
                            <span className="whiteboard-popover-icon">
                                {WIDGET_ICONS[spec.id]}
                            </span>
                            {spec.label}
                        </button>
                    ))}
                </div>
            )}
            {colorPickerOpen && (
                <ColorPicker
                    ref={colorPickerRef}
                    value={penColor}
                    resolved={penColor ?? colors.stroke}
                    recent={recentColors}
                    pinned={pinnedColors}
                    onApply={applyColor}
                    onTogglePin={togglePinnedColor}
                />
            )}

            <CloudConflictDialog cloud={cloud} label="whiteboard" />
        </div>
    );
}
