import { openSync } from "fontkit";
import { mkdirSync, existsSync, writeFileSync } from "node:fs";

const font = openSync(process.argv[2]);
const sample = process.argv[3];
const glyphs = sample
    ? font.layout(sample).glyphs
    : Array.from({ length: font.numGlyphs }, (_, id) => font.getGlyph(id));

const { minX, minY, maxX, maxY } = font.bbox;
const pad = Math.ceil(font.unitsPerEm * 0.05);
const w = maxX - minX + 2 * pad;
const h = maxY - minY + 2 * pad;

mkdirSync("letter-masters", { recursive: true });

for (const glyph of glyphs) {
    const name = (glyph.name || "glyph").replace(/[^\w.-]/g, "_");
    const file = `letter-masters/${glyph.id}-${name}.svg`;
    if (existsSync(file)) continue; // Never overwrite guides you've drawn.

    // Convert the font's upward Y axis to SVG's downward Y axis.
    const ink = glyph.path
        .transform(1, 0, 0, -1, pad - minX, pad + maxY)
        .toSVG();
    if (!ink) continue; // Spaces need spacing, not masks.

    writeFileSync(
        file,
        `<svg xmlns="http://www.w3.org/2000/svg"
    xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
    width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" data-glyph="${glyph.id}">
    <g inkscape:groupmode="layer" inkscape:label="Font">
      <path id="ink" d="${ink}"/>
    </g>
    <g id="guides" inkscape:groupmode="layer" inkscape:label="Pen guides"/>
  </svg>`,
    );
    console.log(file);
}
