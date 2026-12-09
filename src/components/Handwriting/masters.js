// Registers every pen-stroke master in /letter-masters with Vite's raw-text
// loader. Adding a new traced glyph is just adding the SVG file to that folder
// (with its "Pen guides" layer authored in Inkscape) - no code changes needed.
import { parseMaster } from "./parseMaster";

const sources = import.meta.glob("../../../letter-masters/*.svg", {
    query: "?raw",
    import: "default",
    eager: true,
});

/** character -> parsed glyph, for every master that has an ink outline. */
export const GLYPHS = new Map();

/** Glyphs whose pen guides have been traced, so they can animate. */
export const TRACED_GLYPHS = new Map();

/** Masters that have an ink outline but no pen guides traced yet. */
export const PENDING_GLYPHS = [];

for (const [filePath, raw] of Object.entries(sources)) {
    const fileName = filePath.split("/").pop();
    const glyph = parseMaster(fileName, raw);
    if (!glyph) continue;
    GLYPHS.set(glyph.character, glyph);
    if (glyph.strokes.length > 0) {
        TRACED_GLYPHS.set(glyph.character, glyph);
    } else {
        PENDING_GLYPHS.push(fileName.replace(/\.svg$/i, ""));
    }
}

PENDING_GLYPHS.sort();

export const glyphFor = (character) => GLYPHS.get(character) ?? null;
