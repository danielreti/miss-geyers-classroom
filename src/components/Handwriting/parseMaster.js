// Pure parser for the Inkscape pen-stroke masters in /letter-masters.
//
// A master is a full-canvas SVG with two layers:
//   * "Font"       -> a single filled outline path with id="ink" (the letter shape)
//   * "Pen guides" -> the centre-line strokes the pen follows, id="path1", "path2", ...
// The numeric suffix of each guide id is the order the strokes are written in, so
// the guides are sorted by it rather than by document order.
//
// Kept free of Vite-specific syntax so it can be exercised directly with Node.

/** Canvas the masters are authored on, in master units. */
export const TEMPLATE_BASELINE = 940;
/** x-height line of the pen-guide template, in master units. */
export const TEMPLATE_X_HEIGHT = 521;
/** Space kept either side of a glyph so strokes never touch a neighbour. */
export const GLYPH_PADDING = 36;
/**
 * How far a glyph's tail may reach past its own box, into the space of the
 * letter before or after it. Most tails only tuck into the padding; the j is
 * written with a long sweep that passes under the letter before it.
 */
const TAIL_POKE = { j: 280 };
/** Overhang allowed for every other tailed glyph (g, p, q, y). */
const DEFAULT_TAIL_POKE = 30;

// The board draws its rules at thirds, but the master template puts the
// x-height line at 521/1353 and the baseline at 940/1353. Framing every glyph
// with this viewBox maps the template's x-height line onto the board's sky rule
// and the template's baseline onto the board's baseline rule, so glyphs sit on
// the lines regardless of the board's pixel height.
export const VIEWBOX_HEIGHT = (TEMPLATE_BASELINE - TEMPLATE_X_HEIGHT) * 3;
export const VIEWBOX_Y = TEMPLATE_X_HEIGHT - VIEWBOX_HEIGHT / 3;

/** The board's sky rule, in master units. Tall letters should reach it. */
export const SKY_LINE = VIEWBOX_Y;
/** A glyph counts as tall when its ink rises this far above the x-height line. */
const TALL_TOLERANCE = 200;
/** Never stretch further than this, however short the traced ink is. */
const MAX_STRETCH = 1.5;
/**
 * Ink ending more than this far below the baseline hangs below the line: the
 * descenders (g, j, p, q, y) and the tail of Q. Round letters overshoot by
 * only 5-11 units, so they stay in the "sits on the line" group.
 */
const DESCENDER_TOLERANCE = 20;

/**
 * True when the ink ends well below the baseline. Those glyphs keep the
 * template's own baseline: a descender's body lands on the line with its tail
 * in the dirt, and Q's circle lands on the line with its tail hanging below.
 * Everything else has its ink bottom placed on the baseline rule.
 */
const descends = (bounds) =>
    bounds.maxY > TEMPLATE_BASELINE + DESCENDER_TOLERANCE;

/**
 * How much a glyph is stretched so tall letters - capitals, ascenders, ! and ?
 * - reach the sky line. Letters that live in the grass band keep their size:
 * the dots of i and j poke above the x-height line, but by less than
 * TALL_TOLERANCE, so they are left alone. The stretch happens about the
 * baseline, so the glyph still sits exactly on the baseline rule. The top is
 * measured after `drop`, so a letter whose ink is dropped onto the rule still
 * lands on the sky line rather than poking above it.
 */
const stretchToSky = (bounds, drop) => {
    const top = bounds.minY + drop;
    if (top >= TEMPLATE_X_HEIGHT - TALL_TOLERANCE) return 1;
    const scale = (TEMPLATE_BASELINE - SKY_LINE) / (TEMPLATE_BASELINE - top);
    if (!Number.isFinite(scale) || scale <= 1.001 || scale > MAX_STRETCH) {
        return 1;
    }
    return scale;
};

const DEFAULT_STROKE_WIDTH = 70.9;
const CURVE_STEPS = 16;

/** Length of an SVG elliptical arc, sampled densely enough for stroke timing. */
const ellipticalArcLength = (x1, y1, rx, ry, rotation, large, sweep, x2, y2) => {
    if (!(rx > 0) || !(ry > 0)) return Math.hypot(x2 - x1, y2 - y1);
    const phi = (rotation * Math.PI) / 180;
    const cos = Math.cos(phi);
    const sin = Math.sin(phi);
    const dx = (x1 - x2) / 2;
    const dy = (y1 - y2) / 2;
    const x1p = cos * dx + sin * dy;
    const y1p = -sin * dx + cos * dy;
    let radiusX = rx;
    let radiusY = ry;
    const lambda = (x1p * x1p) / (radiusX * radiusX) + (y1p * y1p) / (radiusY * radiusY);
    if (lambda > 1) {
        const scale = Math.sqrt(lambda);
        radiusX *= scale;
        radiusY *= scale;
    }
    const rx2 = radiusX * radiusX;
    const ry2 = radiusY * radiusY;
    const sign = large === sweep ? -1 : 1;
    const numerator = rx2 * ry2 - rx2 * y1p * y1p - ry2 * x1p * x1p;
    const denominator = rx2 * y1p * y1p + ry2 * x1p * x1p;
    const coef = sign * Math.sqrt(Math.max(0, numerator / denominator));
    const cxp = coef * ((radiusX * y1p) / radiusY);
    const cyp = coef * -((radiusY * x1p) / radiusX);
    const angleBetween = (ux, uy, vx, vy) => {
        const dot = ux * vx + uy * vy;
        const mag = Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1;
        let angle = Math.acos(Math.min(1, Math.max(-1, dot / mag)));
        if (ux * vy - uy * vx < 0) angle = -angle;
        return angle;
    };
    const theta1 = angleBetween(1, 0, (x1p - cxp) / radiusX, (y1p - cyp) / radiusY);
    let delta = angleBetween(
        (x1p - cxp) / radiusX,
        (y1p - cyp) / radiusY,
        (-x1p - cxp) / radiusX,
        (-y1p - cyp) / radiusY,
    );
    if (!sweep && delta > 0) delta -= 2 * Math.PI;
    if (sweep && delta < 0) delta += 2 * Math.PI;
    const steps = Math.max(CURVE_STEPS, Math.ceil(Math.abs(delta) / (Math.PI / 16)));
    let length = 0;
    let px = x1;
    let py = y1;
    for (let step = 1; step <= steps; step += 1) {
        const theta = theta1 + (delta * step) / steps;
        const ex = radiusX * Math.cos(theta);
        const ey = radiusY * Math.sin(theta);
        const nx = cos * ex - sin * ey + (cos * cxp - sin * cyp + (x1 + x2) / 2);
        const ny = sin * ex + cos * ey + (sin * cxp + cos * cyp + (y1 + y2) / 2);
        length += Math.hypot(nx - px, ny - py);
        px = nx;
        py = ny;
    }
    return length;
};

const NAMED_CHARACTERS = {
    space: " ",
    period: ".",
    comma: ",",
    exclam: "!",
    question: "?",
    colon: ":",
    semicolon: ";",
    apostrophe: "'",
    quote: '"',
    quotedbl: '"',
    hyphen: "-",
    minus: "-",
    endash: "\u2013",
    emdash: "\u2014",
    underscore: "_",
    slash: "/",
    backslash: "\\",
    parenleft: "(",
    parenright: ")",
    bracketleft: "[",
    bracketright: "]",
    braceleft: "{",
    braceright: "}",
    plus: "+",
    equal: "=",
    asterisk: "*",
    percent: "%",
    dollar: "$",
    numbersign: "#",
    hash: "#",
    at: "@",
    ampersand: "&",
    less: "<",
    greater: ">",
    bar: "|",
    tilde: "~",
    caret: "^",
};

const attribute = (tag, name) => {
    const match = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`).exec(tag ?? "");
    return match ? match[1] : undefined;
};

const styleProperty = (tag, name) => {
    const style = attribute(tag, "style");
    if (!style) return undefined;
    const match = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, "i").exec(
        style,
    );
    return match ? match[1].trim() : undefined;
};

const number = (value) => {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * Maps a master file name onto the character it draws. `1-A.svg` -> "A",
 * `122-period.svg` -> ".", `33-b.svg` -> "b".
 */
export const characterFromFileName = (fileName) => {
    const base = String(fileName)
        .split(/[\\/]/)
        .pop()
        .replace(/\.svg$/i, "");
    const name = base.replace(/^\d+[-_]/, "");
    if (name.length === 1) return name;
    return NAMED_CHARACTERS[name.toLowerCase()] ?? null;
};

/**
 * Bounding box of a path's geometry, curves sampled finely enough to be exact.
 * Pass `above` to measure only the ink at or above that y - used to take a
 * glyph's side bearings from its body, so a descender that swings left can
 * tuck under the letter before it. The travelled length is always complete.
 */
export const pathBounds = (d, { above } = {}) => {
    const tokens =
        String(d).match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ||
        [];
    const bounds = {
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity,
        length: 0,
    };

    const include = (x, y) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
        if (above !== undefined && y > above) return;
        if (x < bounds.minX) bounds.minX = x;
        if (x > bounds.maxX) bounds.maxX = x;
        if (y < bounds.minY) bounds.minY = y;
        if (y > bounds.maxY) bounds.maxY = y;
    };

    let index = 0;
    let command = "";
    let previous = "";
    let x = 0;
    let y = 0;
    let subpathX = 0;
    let subpathY = 0;
    let controlX = 0;
    let controlY = 0;

    const next = () => Number(tokens[index++]);

    const travel = (nx, ny) => {
        bounds.length += Math.hypot(nx - x, ny - y);
        x = nx;
        y = ny;
        include(x, y);
    };

    const cubicTo = (x1, y1, x2, y2, x3, y3) => {
        let px = x;
        let py = y;
        for (let step = 1; step <= CURVE_STEPS; step += 1) {
            const t = step / CURVE_STEPS;
            const u = 1 - t;
            const nx =
                u * u * u * x +
                3 * u * u * t * x1 +
                3 * u * t * t * x2 +
                t * t * t * x3;
            const ny =
                u * u * u * y +
                3 * u * u * t * y1 +
                3 * u * t * t * y2 +
                t * t * t * y3;
            bounds.length += Math.hypot(nx - px, ny - py);
            include(nx, ny);
            px = nx;
            py = ny;
        }
        x = x3;
        y = y3;
    };

    const quadraticTo = (x1, y1, x2, y2) => {
        let px = x;
        let py = y;
        for (let step = 1; step <= CURVE_STEPS; step += 1) {
            const t = step / CURVE_STEPS;
            const u = 1 - t;
            const nx = u * u * x + 2 * u * t * x1 + t * t * x2;
            const ny = u * u * y + 2 * u * t * y1 + t * t * y2;
            bounds.length += Math.hypot(nx - px, ny - py);
            include(nx, ny);
            px = nx;
            py = ny;
        }
        x = x2;
        y = y2;
    };

    let guard = 0;
    while (index < tokens.length && guard < 200000) {
        guard += 1;
        if (/^[a-zA-Z]$/.test(tokens[index])) {
            command = tokens[index];
            index += 1;
        }
        const upper = command.toUpperCase();
        const relative = command !== upper;
        const baseX = relative ? x : 0;
        const baseY = relative ? y : 0;

        switch (upper) {
            case "M": {
                const nx = baseX + next();
                const ny = baseY + next();
                x = nx;
                y = ny;
                subpathX = nx;
                subpathY = ny;
                include(nx, ny);
                command = relative ? "l" : "L";
                break;
            }
            case "L": {
                travel(baseX + next(), baseY + next());
                break;
            }
            case "H": {
                travel(baseX + next(), y);
                break;
            }
            case "V": {
                travel(x, baseY + next());
                break;
            }
            case "C": {
                const x1 = baseX + next();
                const y1 = baseY + next();
                const x2 = baseX + next();
                const y2 = baseY + next();
                cubicTo(x1, y1, x2, y2, baseX + next(), baseY + next());
                controlX = x2;
                controlY = y2;
                break;
            }
            case "S": {
                const smooth = previous === "C" || previous === "S";
                const x1 = smooth ? 2 * x - controlX : x;
                const y1 = smooth ? 2 * y - controlY : y;
                const x2 = baseX + next();
                const y2 = baseY + next();
                cubicTo(x1, y1, x2, y2, baseX + next(), baseY + next());
                controlX = x2;
                controlY = y2;
                break;
            }
            case "Q": {
                const x1 = baseX + next();
                const y1 = baseY + next();
                quadraticTo(x1, y1, baseX + next(), baseY + next());
                controlX = x1;
                controlY = y1;
                break;
            }
            case "T": {
                const smooth = previous === "Q" || previous === "T";
                const x1 = smooth ? 2 * x - controlX : x;
                const y1 = smooth ? 2 * y - controlY : y;
                quadraticTo(x1, y1, baseX + next(), baseY + next());
                controlX = x1;
                controlY = y1;
                break;
            }
            case "A": {
                const rx = Math.abs(next());
                const ry = Math.abs(next());
                const rotation = next();
                const large = next() !== 0;
                const sweep = next() !== 0;
                const nx = baseX + next();
                const ny = baseY + next();
                include(Math.min(x, nx) - rx, Math.min(y, ny) - ry);
                include(Math.max(x, nx) + rx, Math.max(y, ny) + ry);
                bounds.length += ellipticalArcLength(
                    x,
                    y,
                    rx,
                    ry,
                    rotation,
                    large,
                    sweep,
                    nx,
                    ny,
                );
                x = nx;
                y = ny;
                include(x, y);
                break;
            }
            case "Z": {
                travel(subpathX, subpathY);
                command = "";
                break;
            }
            default: {
                index += 1;
                break;
            }
        }
        if (upper !== "M") previous = upper;
    }

    return bounds;
};

/** The opening tag of the pen-guide group, if the master has one. */
const guideGroupTag = (raw) => /<g\b[^>]*\bid="guides"[^>]*>/i.exec(raw)?.[0];

/**
 * The guides layer can carry a transform of its own - Inkscape stores a
 * layer's position that way - so it has to be applied when the strokes are
 * drawn, exactly as any other SVG viewer would.
 */
export const parseGuideTransform = (raw) =>
    attribute(guideGroupTag(raw), "transform") ?? "";

/** The centre-line pen strokes of a master, in writing order. */
export const parsePenGuides = (raw) => {
    const group = /<g\b(?![^>]*\/>)[^>]*\bid="guides"[^>]*>([\s\S]*?)<\/g>/i.exec(
        raw,
    );
    if (!group) return [];

    const strokes = [];
    const tags = group[1].match(/<path\b[^>]*>/gi) ?? [];
    tags.forEach((tag, documentOrder) => {
        const d = attribute(tag, "d");
        if (!d) return;
        const id = attribute(tag, "id") ?? "";
        const suffix = /(\d+)\s*$/.exec(id);
        const width =
            number(attribute(tag, "stroke-width")) ??
            number(styleProperty(tag, "stroke-width")) ??
            DEFAULT_STROKE_WIDTH;
        strokes.push({
            d,
            width,
            order: suffix ? Number(suffix[1]) : null,
            documentOrder,
        });
    });

    // Only trust id numbering when every guide is numbered, otherwise the
    // document order is the author's only signal.
    if (strokes.every((stroke) => stroke.order !== null)) {
        strokes.sort((a, b) => a.order - b.order);
    } else {
        strokes.sort((a, b) => a.documentOrder - b.documentOrder);
    }

    return strokes.map(({ d, width }) => ({
        d,
        width,
        length: pathBounds(d).length,
    }));
};

/**
 * Turns one master file into everything the renderer needs, or null when the
 * file cannot be identified or has no ink outline.
 *
 * Traced glyphs are drawn as their pen strokes; the ink outline is only shown
 * for masters whose pen guides have not been traced yet. The viewBox frames
 * the ink either way, so every glyph lands on the board's rules.
 */
export const parseMaster = (fileName, raw) => {
    if (typeof raw !== "string") return null;

    const svgTag = /<svg\b[^>]*>/i.exec(raw)?.[0];
    if (!svgTag) return null;

    const character = characterFromFileName(fileName);
    if (!character) return null;

    const inkTag = /<path\b[^>]*\bid="ink"[^>]*>/i.exec(raw)?.[0];
    const ink = inkTag ? attribute(inkTag, "d") : undefined;
    if (!ink) return null;

    const bounds = pathBounds(ink);
    if (!Number.isFinite(bounds.minX) || !Number.isFinite(bounds.maxX)) {
        return null;
    }

    const strokes = parsePenGuides(raw);
    const guideTransform = parseGuideTransform(raw);

    // A letter that hangs below the line - a descender, or Q's tail - tucks
    // under the letter before it, so its side bearings come from the body
    // above the baseline rather than from the tail's swing. Each glyph's tail
    // may reach a set distance past its box: a little for most, right under
    // the letter before it for the j.
    const body = descends(bounds)
        ? pathBounds(ink, { above: TEMPLATE_BASELINE })
        : bounds;
    const spaced = Number.isFinite(body.minX) ? body : bounds;
    const poke = TAIL_POKE[character] ?? DEFAULT_TAIL_POKE;
    const left = Math.min(spaced.minX - GLYPH_PADDING, bounds.minX + poke);
    const right = Math.max(spaced.maxX + GLYPH_PADDING, bounds.maxX - poke);
    const width = Math.ceil(right - left);
    // Where the box would sit with only the cautious overhang. The difference
    // is the room a tailed neighbour needs to stay clear of this glyph's
    // generous tail - the board adds it when the letter before also hangs
    // below the line.
    const cautiousLeft = Math.min(
        spaced.minX - GLYPH_PADDING,
        bounds.minX + DEFAULT_TAIL_POKE,
    );

    // Tall letters are stretched about the baseline so their tops meet the sky
    // line. Letters that sit on the baseline have their ink dropped onto it
    // (which also absorbs a round letter's overshoot); descenders keep the
    // template's baseline so their tails fall into the dirt band. The viewBox
    // never moves, so the board's rules stay exactly where they were.
    const baseline = TEMPLATE_BASELINE;
    const drop = descends(bounds) ? 0 : baseline - bounds.maxY;
    const scale = stretchToSky(bounds, drop);
    const centre = width / 2;
    const scaledWidth = Math.ceil(width * scale);

    return {
        character,
        ink,
        strokes,
        guideTransform,
        bounds: {
            top: bounds.minY,
            base: bounds.maxY,
            left: bounds.minX,
            right: bounds.maxX,
        },
        width: scaledWidth,
        scale,
        drop,
        tailed: descends(bounds),
        tailRoom: Math.round((left - cautiousLeft) * scale),
        viewBox: `${(width - scaledWidth) / 2} ${VIEWBOX_Y} ${scaledWidth} ${VIEWBOX_HEIGHT}`,
        // Baseline-aligned: the ink is placed on the template's baseline (or
        // left on it, for descenders), and any stretch is applied about that
        // same point.
        transform:
            scale === 1
                ? `translate(${-left} ${drop})`
                : `translate(${centre} ${baseline}) scale(${scale}) ` +
                  `translate(${-centre} ${-baseline}) ` +
                  `translate(${-left} ${drop})`,
        padding: { left: bounds.minX - left, right: right - bounds.maxX },
    };
};
