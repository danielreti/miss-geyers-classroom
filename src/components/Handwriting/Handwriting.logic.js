// Pure layout helper for the handwriting board. Kept free of React, Vite and
// DOM APIs so it can be exercised with Node, like the other *.logic.js modules.

/** Width of a word space as a fraction of the board height (see the CSS). */
export const SPACE_RATIO = 0.3;

/**
 * Splits a run of characters into lines that fit `availableWidth`. Items are
 * `{ character, index, width }`; spaces are separators and never start or end a
 * line. Words stay whole while they fit, and a word longer than a whole line is
 * broken between its letters so nothing ever overflows the board.
 */
export const wrapIntoLines = (items, availableWidth) => {
    const lines = [];
    let line = [];
    let lineWidth = 0;
    let word = [];
    let pendingSpace = null;

    const flush = () => {
        if (line.length) lines.push(line);
        line = [];
        lineWidth = 0;
    };

    const endWord = (space) => {
        if (!word.length) return;
        const wordWidth = word.reduce((total, item) => total + item.width, 0);
        const gap = line.length > 0 && space ? space.width : 0;
        if (lineWidth + gap + wordWidth <= availableWidth) {
            if (gap) line.push(space);
            line.push(...word);
            lineWidth += gap + wordWidth;
        } else if (wordWidth <= availableWidth) {
            flush();
            line.push(...word);
            lineWidth = wordWidth;
        } else {
            flush();
            for (const item of word) {
                if (line.length > 0 && lineWidth + item.width > availableWidth) {
                    flush();
                }
                line.push(item);
                lineWidth += item.width;
            }
        }
        word = [];
    };

    for (const item of items) {
        if (item.character === " ") {
            endWord(pendingSpace);
            pendingSpace = item;
        } else {
            word.push(item);
        }
    }
    endWord(pendingSpace);
    flush();
    return lines;
};
