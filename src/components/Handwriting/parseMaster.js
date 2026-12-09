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

// A mask's region is measured in the coordinate system of the element that
// references it, which for the ink path is the raw master units - before the
// framing transform. The region therefore has to cover the guides as well as
// the ink, plus room for the soft blur on the leading edge of the pen.
const MASK_MARGIN = 120;

// The board draws its rules at thirds, but the master template puts the
// x-height line at 521/1353 and the baseline at 940/1353. Framing every glyph
// with this viewBox maps the template's x-height line onto the board's sky rule
// and the template's baseline onto the board's baseline rule, so glyphs sit on
// the lines regardless of the board's pixel height.
export const VIEWBOX_HEIGHT = (TEMPLATE_BASELINE - TEMPLATE_X_HEIGHT) * 3;
export const VIEWBOX_Y = TEMPLATE_X_HEIGHT - VIEWBOX_HEIGHT / 3;

const DEFAULT_STROKE_WIDTH = 70.9;
const CURVE_STEPS = 16;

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

/** Bounding box of a path's geometry, curves sampled finely enough to be exact. */
export const pathBounds = (d) => {
    const tokens =
        String(d).match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ||
        [];
    const bounds = {
        minX: Infinity,
        minY: Infinity,
        maxX: -Infinity,
        maxY: -Infinity,
    };

    const include = (x, y) => {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return;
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

    const cubicTo = (x1, y1, x2, y2, x3, y3) => {
        for (let step = 1; step <= CURVE_STEPS; step += 1) {
            const t = step / CURVE_STEPS;
            const u = 1 - t;
            include(
                u * u * u * x +
                    3 * u * u * t * x1 +
                    3 * u * t * t * x2 +
                    t * t * t * x3,
                u * u * u * y +
                    3 * u * u * t * y1 +
                    3 * u * t * t * y2 +
                    t * t * t * y3,
            );
        }
        x = x3;
        y = y3;
    };

    const quadraticTo = (x1, y1, x2, y2) => {
        for (let step = 1; step <= CURVE_STEPS; step += 1) {
            const t = step / CURVE_STEPS;
            const u = 1 - t;
            include(
                u * u * x + 2 * u * t * x1 + t * t * x2,
                u * u * y + 2 * u * t * y1 + t * t * y2,
            );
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
                x = baseX + next();
                y = baseY + next();
                include(x, y);
                break;
            }
            case "H": {
                x = baseX + next();
                include(x, y);
                break;
            }
            case "V": {
                y = baseY + next();
                include(x, y);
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
                next();
                next();
                next();
                const nx = baseX + next();
                const ny = baseY + next();
                include(Math.min(x, nx) - rx, Math.min(y, ny) - ry);
                include(Math.max(x, nx) + rx, Math.max(y, ny) + ry);
                x = nx;
                y = ny;
                include(x, y);
                break;
            }
            case "Z": {
                x = subpathX;
                y = subpathY;
                include(x, y);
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

    return strokes.map(({ d, width }) => ({ d, width }));
};

/**
 * Turns one master file into everything the renderer needs, or null when the
 * file cannot be identified or has no ink outline.
 *
 * The viewBox frames the ink, because the ink is always what ends up visible -
 * the pen guides only decide how much of it has been revealed. Strokes is empty
 * for masters whose pen guides have not been traced yet; those still render,
 * just without stroke order.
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

    const left = bounds.minX - GLYPH_PADDING;
    const width = Math.ceil(bounds.maxX + GLYPH_PADDING - left);
    const right = bounds.maxX + GLYPH_PADDING;

    const strokes = parsePenGuides(raw);

    // The mask region is measured in raw master units (the ink path's own
    // coordinate system), so it has to span the guides as well as the ink -
    // otherwise the region clips away any stroke that reaches past the ink.
    const maskBounds = {
        minX: bounds.minX,
        minY: bounds.minY,
        maxX: bounds.maxX,
        maxY: bounds.maxY,
    };
    strokes.forEach(({ d, width: strokeWidth }) => {
        const strokeBounds = pathBounds(d);
        if (!Number.isFinite(strokeBounds.minX)) return;
        const half = strokeWidth / 2;
        maskBounds.minX = Math.min(maskBounds.minX, strokeBounds.minX - half);
        maskBounds.minY = Math.min(maskBounds.minY, strokeBounds.minY - half);
        maskBounds.maxX = Math.max(maskBounds.maxX, strokeBounds.maxX + half);
        maskBounds.maxY = Math.max(maskBounds.maxY, strokeBounds.maxY + half);
    });

    return {
        character,
        ink,
        strokes,
        bounds: {
            top: bounds.minY,
            base: bounds.maxY,
            left: bounds.minX,
            right: bounds.maxX,
        },
        width,
        viewBox: `0 ${VIEWBOX_Y} ${width} ${VIEWBOX_HEIGHT}`,
        // Baseline-aligned: the ink's own baseline lands on the template
        // baseline so every glyph sits on the board's baseline rule.
        transform: `translate(${-left} ${TEMPLATE_BASELINE - bounds.maxY})`,
        padding: { left: bounds.minX - left, right: right - bounds.maxX },
        mask: {
            x: Math.floor(maskBounds.minX - MASK_MARGIN),
            y: Math.floor(maskBounds.minY - MASK_MARGIN),
            width: Math.ceil(maskBounds.maxX - maskBounds.minX + MASK_MARGIN * 2),
            height: Math.ceil(maskBounds.maxY - maskBounds.minY + MASK_MARGIN * 2),
        },
    };
};
