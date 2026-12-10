// Pure model and geometry for the whiteboard. Canvases are plain records and
// everything works in world coordinates, so the board is unbounded: the view
// says which part of the world the screen is looking at, and the grid is only
// ever generated for the visible range.
//
// Kept free of React and Vite-specific syntax so it can be exercised with Node.

export const STORAGE_KEY = "gg-whiteboard";
export const STORAGE_VERSION = 1;

/** Widget kinds the board understands; validated when loading saved data. */
export const WIDGET_TYPES = ["dice", "timer", "days", "calendar"];

/** Tool settings restored between visits. */
export const DEFAULT_SETTINGS = {
    tool: "pen",
    penWidth: 4,
    penColor: null,
    eraserMode: "stroke",
    recentColors: [],
    pinnedColors: [],
};

/** Accepts #rgb or #rrggbb (with or without #); returns #rrggbb or null. */
export const normalizeHex = (value) => {
    if (typeof value !== "string") return null;
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
    if (!match) return null;
    let body = match[1].toLowerCase();
    if (body.length === 3) {
        body = body
            .split("")
            .map((character) => character + character)
            .join("");
    }
    return `#${body}`;
};

/** #rrggbb -> { h: 0..360, s: 0..1, v: 0..1 }. */
export const hexToHsv = (hex) => {
    const normalized = normalizeHex(hex);
    if (!normalized) return { h: 0, s: 0, v: 0 };
    const r = Number.parseInt(normalized.slice(1, 3), 16) / 255;
    const g = Number.parseInt(normalized.slice(3, 5), 16) / 255;
    const b = Number.parseInt(normalized.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const delta = max - min;
    let h = 0;
    if (delta > 0) {
        if (max === r) h = 60 * (((g - b) / delta) % 6);
        else if (max === g) h = 60 * ((b - r) / delta + 2);
        else h = 60 * ((r - g) / delta + 4);
    }
    if (h < 0) h += 360;
    return { h, s: max === 0 ? 0 : delta / max, v: max };
};

/** { h, s, v } -> #rrggbb. */
export const hsvToHex = (h, s, v) => {
    const hue = ((h % 360) + 360) % 360;
    const sat = Math.min(1, Math.max(0, s));
    const val = Math.min(1, Math.max(0, v));
    const c = val * sat;
    const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
    const m = val - c;
    let r = 0;
    let g = 0;
    let b = 0;
    if (hue < 60) {
        r = c;
        g = x;
    } else if (hue < 120) {
        r = x;
        g = c;
    } else if (hue < 180) {
        g = c;
        b = x;
    } else if (hue < 240) {
        g = x;
        b = c;
    } else if (hue < 300) {
        r = x;
        b = c;
    } else {
        r = c;
        b = x;
    }
    const toHex = (channel) =>
        Math.round((channel + m) * 255)
            .toString(16)
            .padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

/** World units between grid lines and grid dots. */
export const GRID_SPACING = 50;
/** Pen widths in world units (thin, medium, thick). */
export const PEN_SIZES = [2, 4, 8];
export const MIN_SCALE = 0.1;
export const MAX_SCALE = 8;
/** Eraser radius in screen pixels, converted to world units when used. */
export const ERASER_RADIUS = 14;
/** How many undo steps each canvas remembers. */
export const HISTORY_LIMIT = 60;

export const createId = () => {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
};

/**
 * A fresh canvas, centred on the world origin so the first stroke lands in
 * the middle of the screen whatever the viewport size is.
 */
export const createCanvasRecord = (name, size = { width: 900, height: 650 }) => ({
    id: createId(),
    name,
    grid: "none",
    view: { x: -size.width / 2, y: -size.height / 2, scale: 1 },
    strokes: [],
    widgets: [],
    past: [],
    future: [],
});

export const nextCanvasName = (canvases) => {
    let n = canvases.length + 1;
    const taken = new Set(canvases.map((canvas) => canvas.name));
    while (taken.has(`Canvas ${n}`)) n += 1;
    return `Canvas ${n}`;
};

export const screenToWorld = (view, sx, sy) => ({
    x: view.x + sx / view.scale,
    y: view.y + sy / view.scale,
});

export const worldToScreen = (view, wx, wy) => ({
    x: (wx - view.x) * view.scale,
    y: (wy - view.y) * view.scale,
});

export const clampScale = (scale) =>
    Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

/** Zooms keeping the world point under (sx, sy) pinned to that screen spot. */
export const zoomViewAt = (view, sx, sy, factor) => {
    const scale = clampScale(view.scale * factor);
    if (scale === view.scale) return view;
    return {
        x: view.x + sx / view.scale - sx / scale,
        y: view.y + sy / view.scale - sy / scale,
        scale,
    };
};

export const pointInRect = (point, rect) =>
    point.x >= rect.minX &&
    point.x <= rect.maxX &&
    point.y >= rect.minY &&
    point.y <= rect.maxY;

export const normalizeRect = (a, b) => ({
    minX: Math.min(a.x, b.x),
    minY: Math.min(a.y, b.y),
    maxX: Math.max(a.x, b.x),
    maxY: Math.max(a.y, b.y),
});

export const distanceToSegment = (px, py, ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

const cross = (ox, oy, px, py, qx, qy) =>
    (px - ox) * (qy - oy) - (py - oy) * (qx - ox);

const onSegment = (p, q, r) =>
    Math.min(p.x, r.x) <= q.x &&
    q.x <= Math.max(p.x, r.x) &&
    Math.min(p.y, r.y) <= q.y &&
    q.y <= Math.max(p.y, r.y);

const segmentsIntersect = (a, b, c, d) => {
    const o1 = cross(a.x, a.y, b.x, b.y, c.x, c.y);
    const o2 = cross(a.x, a.y, b.x, b.y, d.x, d.y);
    const o3 = cross(c.x, c.y, d.x, d.y, a.x, a.y);
    const o4 = cross(c.x, c.y, d.x, d.y, b.x, b.y);
    if (
        ((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) &&
        ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))
    ) {
        return true;
    }
    // Touching an endpoint or overlapping while collinear still counts, so a
    // stroke that grazes a marquee edge is selected.
    if (o1 === 0 && onSegment(a, c, b)) return true;
    if (o2 === 0 && onSegment(a, d, b)) return true;
    if (o3 === 0 && onSegment(c, a, d)) return true;
    if (o4 === 0 && onSegment(c, b, d)) return true;
    return false;
};

/** Shortest distance between two segments; 0 when they cross. */
export const segmentDistance = (a1, a2, b1, b2) => {
    if (segmentsIntersect(a1, a2, b1, b2)) return 0;
    return Math.min(
        distanceToSegment(b1.x, b1.y, a1.x, a1.y, a2.x, a2.y),
        distanceToSegment(b2.x, b2.y, a1.x, a1.y, a2.x, a2.y),
        distanceToSegment(a1.x, a1.y, b1.x, b1.y, b2.x, b2.y),
        distanceToSegment(a2.x, a2.y, b1.x, b1.y, b2.x, b2.y),
    );
};

/**
 * True when the stroke's path comes within `radius` of the segment a-b. Used
 * by the eraser, which deletes whole strokes it touches.
 */
export const strokeNearSegment = (stroke, a, b, radius) => {
    const reach = radius + stroke.width / 2;
    const points = stroke.points;
    if (points.length === 1) {
        return (
            distanceToSegment(points[0].x, points[0].y, a.x, a.y, b.x, b.y) <=
            reach
        );
    }
    for (let i = 0; i + 1 < points.length; i += 1) {
        if (segmentDistance(points[i], points[i + 1], a, b) <= reach) {
            return true;
        }
    }
    return false;
};

/**
 * The t-range of segment a-b within `reach` of segment c-d, or null when
 * untouched. The capsule around c-d is convex, so the erased part of a line is
 * a single interval: sampled coarsely, then bisected down to the edges.
 */
const segmentErasedRange = (a, b, c, d, reach) => {
    const distAt = (t) =>
        distanceToSegment(
            a.x + (b.x - a.x) * t,
            a.y + (b.y - a.y) * t,
            c.x,
            c.y,
            d.x,
            d.y,
        ) - reach;
    const steps = Math.max(
        4,
        Math.min(
            64,
            Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(reach / 2, 1)),
        ),
    );
    const bisect = (insideT, outsideT) => {
        let inside = insideT;
        let outside = outsideT;
        for (let i = 0; i < 18; i += 1) {
            const mid = (inside + outside) / 2;
            if (distAt(mid) <= 0) inside = mid;
            else outside = mid;
        }
        return (inside + outside) / 2;
    };
    let first = null;
    let last = null;
    let previousT = 0;
    let previousInside = distAt(0) <= 0;
    if (previousInside) first = 0;
    for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const inside = distAt(t) <= 0;
        if (inside !== previousInside) {
            const crossing = previousInside
                ? bisect(previousT, t)
                : bisect(t, previousT);
            if (previousInside) last = crossing;
            else if (first === null) first = crossing;
        }
        previousT = t;
        previousInside = inside;
    }
    if (previousInside) last = 1;
    if (first === null || last === null) return null;
    return [first, last];
};

/**
 * Splits one stroke around the eraser capsule (segment c-d, `reach` radius).
 * Returns the surviving pieces as new strokes (fresh ids), the original array
 * when nothing was touched, or [] when the stroke is erased completely.
 */
export const splitStroke = (stroke, c, d, reach) => {
    const points = stroke.points;
    if (points.length === 1) {
        return distanceToSegment(
            points[0].x,
            points[0].y,
            c.x,
            c.y,
            d.x,
            d.y,
        ) <= reach
            ? []
            : [stroke];
    }
    const pieces = [];
    let current = [];
    let touched = false;
    const flush = () => {
        if (current.length >= 2) pieces.push(current);
        current = [];
    };
    const at = (a, b, t) => ({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
    });
    for (let i = 0; i + 1 < points.length; i += 1) {
        const a = points[i];
        const b = points[i + 1];
        const range = segmentErasedRange(a, b, c, d, reach);
        if (!range) {
            if (current.length === 0) current.push(a);
            current.push(b);
            continue;
        }
        touched = true;
        const t0 = range[0];
        const t1 = range[1];
        if (t0 > 0) {
            if (current.length === 0) current.push(a);
            current.push(at(a, b, t0));
        }
        flush();
        if (t1 < 1) {
            current.push(at(a, b, t1));
            current.push(b);
        }
    }
    flush();
    if (!touched) return [stroke];
    return pieces.map((piece) => ({ ...stroke, id: createId(), points: piece }));
};

/**
 * The partial eraser: rubs out just the part of each stroke the eraser capsule
 * touches, splitting strokes where needed. Returns the original array when
 * nothing changed so callers can skip a state update.
 */
export const erasePartialAlong = (strokes, c, d, radius) => {
    let changed = false;
    const next = [];
    for (const stroke of strokes) {
        const reach = radius + stroke.width / 2;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const point of stroke.points) {
            if (point.x < minX) minX = point.x;
            if (point.x > maxX) maxX = point.x;
            if (point.y < minY) minY = point.y;
            if (point.y > maxY) maxY = point.y;
        }
        if (
            maxX < Math.min(c.x, d.x) - reach ||
            minX > Math.max(c.x, d.x) + reach ||
            maxY < Math.min(c.y, d.y) - reach ||
            minY > Math.max(c.y, d.y) + reach
        ) {
            next.push(stroke);
            continue;
        }
        const pieces = splitStroke(stroke, c, d, reach);
        if (pieces.length === 1 && pieces[0] === stroke) {
            next.push(stroke);
            continue;
        }
        changed = true;
        next.push(...pieces);
    }
    return changed ? next : strokes;
};

/** True when any part of the stroke's path lies inside the rectangle. */
export const strokeIntersectsRect = (stroke, rect) => {
    const points = stroke.points;
    if (points.some((point) => pointInRect(point, rect))) return true;
    if (points.length === 1) return false;
    const corners = [
        { x: rect.minX, y: rect.minY },
        { x: rect.maxX, y: rect.minY },
        { x: rect.maxX, y: rect.maxY },
        { x: rect.minX, y: rect.maxY },
    ];
    for (let i = 0; i + 1 < points.length; i += 1) {
        for (let c = 0; c < 4; c += 1) {
            if (
                segmentsIntersect(
                    points[i],
                    points[i + 1],
                    corners[c],
                    corners[(c + 1) % 4],
                )
            ) {
                return true;
            }
        }
    }
    return false;
};

/** Bounding box of the strokes, padded by half a stroke width. Null if empty. */
export const strokeBounds = (strokes) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const stroke of strokes) {
        const half = stroke.width / 2;
        for (const point of stroke.points) {
            if (point.x - half < minX) minX = point.x - half;
            if (point.x + half > maxX) maxX = point.x + half;
            if (point.y - half < minY) minY = point.y - half;
            if (point.y + half > maxY) maxY = point.y + half;
        }
    }
    if (!Number.isFinite(minX)) return null;
    return { minX, minY, maxX, maxY };
};

/** Moves every stroke whose id is in `ids`; returns a new strokes array. */
export const translateStrokes = (strokes, ids, dx, dy) => {
    if (dx === 0 && dy === 0) return strokes;
    return strokes.map((stroke) =>
        ids.has(stroke.id)
            ? {
                  ...stroke,
                  points: stroke.points.map((point) => ({
                      x: point.x + dx,
                      y: point.y + dy,
                  })),
              }
            : stroke,
    );
};

/** Ids of every stroke that touches the rectangle. */
export const strokesInRect = (strokes, rect) => {
    const ids = new Set();
    for (const stroke of strokes) {
        if (strokeIntersectsRect(stroke, rect)) ids.add(stroke.id);
    }
    return ids;
};

// Smallest |diff| wins so a widget snaps to the nearest of several candidates.
const bestSnap = (edges, targets, threshold) => {
    let best = null;
    for (const edge of edges) {
        for (const target of targets) {
            const diff = target - edge;
            if (Math.abs(diff) > threshold) continue;
            if (best === null || Math.abs(diff) < Math.abs(best)) best = diff;
        }
    }
    return best ?? 0;
};

/**
 * Nudges a widget rectangle so its edges or centres line up with the other
 * widgets' edges or centres when within `threshold` world units. Axes are
 * independent, and the smallest correction wins on each.
 */
export const snapWidgetPosition = (rect, others, threshold) => {
    if (others.length === 0 || threshold <= 0) {
        return { x: rect.x, y: rect.y };
    }
    const xTargets = [];
    const yTargets = [];
    for (const other of others) {
        xTargets.push(other.x, other.x + other.width / 2, other.x + other.width);
        yTargets.push(
            other.y,
            other.y + other.height / 2,
            other.y + other.height,
        );
    }
    const dx = bestSnap(
        [rect.x, rect.x + rect.width / 2, rect.x + rect.width],
        xTargets,
        threshold,
    );
    const dy = bestSnap(
        [rect.y, rect.y + rect.height / 2, rect.y + rect.height],
        yTargets,
        threshold,
    );
    return { x: rect.x + dx, y: rect.y + dy };
};

const round1 = (value) => Math.round(value * 10) / 10;

/** Everything the board needs, compacted for localStorage. No history. */
export const serializeBoards = (canvases, activeId, settings) =>
    JSON.stringify({
        version: STORAGE_VERSION,
        activeId,
        settings,
        canvases: canvases.map((canvas) => ({
            id: canvas.id,
            name: canvas.name,
            grid: canvas.grid,
            view: {
                x: round1(canvas.view.x),
                y: round1(canvas.view.y),
                scale: canvas.view.scale,
            },
            strokes: canvas.strokes.map((stroke) => ({
                id: stroke.id,
                width: stroke.width,
                color: stroke.color ?? undefined,
                points: stroke.points.map((point) => [
                    round1(point.x),
                    round1(point.y),
                ]),
            })),
            widgets: (canvas.widgets ?? []).map((widget) => ({
                id: widget.id,
                type: widget.type,
                x: round1(widget.x),
                y: round1(widget.y),
                width: round1(widget.width),
                height: round1(widget.height),
                config: widget.config,
            })),
        })),
    });

const TOOL_IDS = ["pen", "eraser", "select", "hand"];
const ERASER_MODE_IDS = ["stroke", "partial"];

const readColorList = (value) => {
    if (!Array.isArray(value)) return [];
    const colors = [];
    for (const entry of value) {
        const hex = normalizeHex(entry);
        if (hex && !colors.includes(hex)) colors.push(hex);
    }
    return colors.slice(0, 12);
};

const readSettings = (settings) => {
    if (!settings || typeof settings !== "object") return { ...DEFAULT_SETTINGS };
    // Older saves stored a pen-size index; convert it once to a width.
    const legacyWidth =
        Number.isInteger(settings.penSize) &&
        settings.penSize >= 0 &&
        settings.penSize < PEN_SIZES.length
            ? PEN_SIZES[settings.penSize]
            : null;
    const penWidth = Number.isFinite(settings.penWidth)
        ? Math.min(24, Math.max(1, settings.penWidth))
        : legacyWidth;
    return {
        tool: TOOL_IDS.includes(settings.tool) ? settings.tool : DEFAULT_SETTINGS.tool,
        penWidth: penWidth ?? DEFAULT_SETTINGS.penWidth,
        penColor: normalizeHex(settings.penColor),
        eraserMode: ERASER_MODE_IDS.includes(settings.eraserMode)
            ? settings.eraserMode
            : DEFAULT_SETTINGS.eraserMode,
        recentColors: readColorList(settings.recentColors),
        pinnedColors: readColorList(settings.pinnedColors),
    };
};

/** Reads saved boards back, dropping anything malformed. Null when unusable. */
export const deserializeBoards = (raw) => {
    let data;
    try {
        data = JSON.parse(raw);
    } catch {
        return null;
    }
    if (
        !data ||
        data.version !== STORAGE_VERSION ||
        !Array.isArray(data.canvases)
    ) {
        return null;
    }
    const canvases = [];
    for (const item of data.canvases) {
        if (!item || typeof item.id !== "string") continue;
        const strokes = [];
        if (Array.isArray(item.strokes)) {
            for (const stroke of item.strokes) {
                if (!stroke || !Array.isArray(stroke.points)) continue;
                const points = [];
                for (const point of stroke.points) {
                    if (
                        Array.isArray(point) &&
                        Number.isFinite(point[0]) &&
                        Number.isFinite(point[1])
                    ) {
                        points.push({ x: point[0], y: point[1] });
                    }
                }
                if (points.length === 0) continue;
                strokes.push({
                    id: typeof stroke.id === "string" ? stroke.id : createId(),
                    width: Number.isFinite(stroke.width)
                        ? stroke.width
                        : PEN_SIZES[1],
                    color:
                        typeof stroke.color === "string" &&
                        /^#[0-9a-f]{6}$/i.test(stroke.color)
                            ? stroke.color
                            : null,
                    points,
                });
            }
        }
        const view =
            item.view &&
            Number.isFinite(item.view.x) &&
            Number.isFinite(item.view.y) &&
            Number.isFinite(item.view.scale)
                ? {
                      x: item.view.x,
                      y: item.view.y,
                      scale: clampScale(item.view.scale),
                  }
                : { x: 0, y: 0, scale: 1 };
        const widgets = [];
        if (Array.isArray(item.widgets)) {
            for (const widget of item.widgets) {
                if (!widget || typeof widget.id !== "string") continue;
                if (!WIDGET_TYPES.includes(widget.type)) continue;
                if (
                    !Number.isFinite(widget.x) ||
                    !Number.isFinite(widget.y) ||
                    !Number.isFinite(widget.width) ||
                    !Number.isFinite(widget.height)
                ) {
                    continue;
                }
                widgets.push({
                    id: widget.id,
                    type: widget.type,
                    x: widget.x,
                    y: widget.y,
                    width: Math.max(80, widget.width),
                    height: Math.max(60, widget.height),
                    config:
                        widget.config && typeof widget.config === "object"
                            ? { ...widget.config }
                            : {},
                });
            }
        }
        canvases.push({
            id: item.id,
            name:
                typeof item.name === "string" && item.name
                    ? item.name
                    : `Canvas ${canvases.length + 1}`,
            grid:
                item.grid === "lined" ||
                item.grid === "dotted" ||
                item.grid === "square"
                    ? item.grid
                    : "none",
            view,
            strokes,
            widgets,
            past: [],
            future: [],
        });
    }
    if (canvases.length === 0) return null;
    const activeId = canvases.some((canvas) => canvas.id === data.activeId)
        ? data.activeId
        : canvases[0].id;
    return { canvases, activeId, settings: readSettings(data.settings) };
};

