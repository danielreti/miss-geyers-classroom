import { useEffect, useMemo, useRef, useState } from "react";
import { glyphFor, GLYPHS } from "./masters";
import { VIEWBOX_HEIGHT } from "./parseMaster";
import { SPACE_RATIO, wrapIntoLines } from "./Handwriting.logic.js";
import "./Handwriting.css";

// A traced glyph is drawn as its pen strokes, one at a time: each guide is a
// stroke whose dash is exactly as long as the path, so animating
// stroke-dashoffset draws that stroke and leaves every later stroke hidden.
// Speed is a constant centre-line length per second: a long stroke takes longer
// than a short one, and the next stroke waits until the current one finishes.
// Round caps make the leading edge read as the pen tip, so a stroke looks like
// it is being written rather than revealed. Glyphs whose guides have not been
// traced yet show their ink outline statically instead.
const PEN_SPEED = 1000;
const STROKE_GAP = 0.07;
// Slack that keeps a parked dash, and its caps, clear of the path it belongs
// to rather than merely touching its ends.
const CAP_SLACK = 8;

const LETTER_DURATION = 650;
const SPACE_DURATION = 180;

// Every glyph SVG is drawn at the board height and keeps its viewBox aspect,
// so its width is the board height scaled by that aspect. Characters with no
// master fall back to the print font, whose width is estimated generously -
// wrapping a little early beats letting a letter overflow the board.
const PRINT_FALLBACK_RATIO = 0.55;

const characterWidth = (character, boardHeight) => {
    if (character === " ") return boardHeight * SPACE_RATIO;
    const glyph = glyphFor(character);
    if (glyph) return (boardHeight * glyph.width) / VIEWBOX_HEIGHT;
    return boardHeight * PRINT_FALLBACK_RATIO;
};

/**
 * A generous tail (the j) only reaches under a neighbour that sits on the
 * line. When the letter before it hangs below the line too, the board leaves
 * room instead: the cautious spacing, plus anything that letter's own ink
 * lets past its box (the q's tail swings right), so the two tails never meet.
 */
const tailRoomBefore = (previous, glyph) => {
    if (!previous?.tailed || !glyph?.tailRoom) return 0;
    const previousPoke = -previous.padding.right;
    const ownSweep = -glyph.padding.left;
    return Math.max(glyph.tailRoom, previousPoke + ownSweep + 6);
};

// A round cap is drawn half a stroke-width beyond each end of the dash, and the
// dash pattern repeats along the path. An undrawn stroke is therefore parked a
// dash-plus-a-cap past the end of its path, which is the only offset that keeps
// the whole dash - and both of its caps - off the path. The gap is made longer
// than the dash for the same reason: with a gap of exactly one dash length the
// next dash in the pattern would start a cap's width before the path's end and
// stamp a round blob there. Ending at zero offset shows the finished stroke,
// caps included, and the extra travel keeps the pen at a constant speed.
const strokeTiming = (stroke) => {
    const length = stroke.length > 0 ? stroke.length : 0;
    const from = length + stroke.width / 2 + CAP_SLACK;
    return {
        from,
        to: 0,
        // A dash one path long, then a gap long enough that the pattern never
        // wraps back onto the path while the stroke is parked.
        gap: length + stroke.width + CAP_SLACK * 2,
        duration: from / PEN_SPEED,
    };
};

const strokePlan = (strokes) => {
    const plan = [];
    let start = 0;
    strokes.forEach((stroke, index) => {
        const timing = strokeTiming(stroke);
        plan.push({ ...timing, delay: start });
        start += timing.duration;
        if (index < strokes.length - 1) start += STROKE_GAP;
    });
    return plan;
};

const letterDuration = (character) => {
    const strokes = glyphFor(character)?.strokes ?? [];
    if (!strokes.length) return LETTER_DURATION;
    const plan = strokePlan(strokes);
    const last = plan[plan.length - 1];
    return Math.round((last.delay + last.duration) * 1000) + 80;
};
/** Characters the board can render, used to sanitise the word input. */
const SUPPORTED_PATTERN = new RegExp(
    `[^${Array.from(GLYPHS.keys())
        .map((character) =>
            character.replace(/[\\\]^-]/g, (match) => `\\${match}`),
        )
        .join("")} ]`,
    "g",
);

function PenGlyph({ glyph, drawKey }) {
    const traced = glyph.strokes.length > 0;
    const plan = strokePlan(glyph.strokes);

    return (
        <svg
            className="handwriting-glyph-svg"
            key={drawKey}
            viewBox={glyph.viewBox}
            aria-hidden="true"
        >
            <g transform={glyph.transform}>
                {traced ? (
                    <g transform={glyph.guideTransform || undefined}>
                        {glyph.strokes.map((stroke, strokeIndex) => {
                            const timing = plan[strokeIndex];
                            const length = stroke.length;
                            return (
                                <path
                                    className="handwriting-pen-stroke"
                                    d={stroke.d}
                                    key={strokeIndex}
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={stroke.width}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    pathLength={length}
                                    strokeDasharray={`${length} ${timing.gap}`}
                                    strokeDashoffset={timing.from}
                                    style={{
                                        "--stroke-from": timing.from,
                                        "--stroke-to": timing.to,
                                        "--stroke-delay": `${timing.delay.toFixed(3)}s`,
                                        "--stroke-duration": `${timing.duration.toFixed(3)}s`,
                                    }}
                                />
                            );
                        })}
                    </g>
                ) : (
                    <path d={glyph.ink} fill="currentColor" />
                )}
            </g>
        </svg>
    );
}

function Letter({
    character,
    index,
    currentIndex,
    replayIndex,
    playbackKey,
    playing,
    onReplay,
    gapBefore = 0,
}) {
    const glyph = glyphFor(character);
    const status =
        replayIndex === index
            ? "drawing"
            : index < currentIndex
              ? "complete"
              : index === currentIndex
                ? "drawing"
                : "waiting";
    const drawKey = `${playbackKey}-${index}`;

    return (
        <button
            className={`handwriting-letter ${status}${status === "drawing" && !playing ? " paused" : ""}`}
            type="button"
            style={gapBefore > 0 ? { marginLeft: `${gapBefore}px` } : undefined}
            onClick={onReplay}
            aria-label={`Replay the letter ${character}`}
            title={`Replay ${character}`}
        >
            {glyph ? (
                <PenGlyph glyph={glyph} drawKey={drawKey} />
            ) : (
                <span className="handwriting-glyph" key={drawKey}>
                    {character}
                </span>
            )}
        </button>
    );
}

export default function Handwriting() {
    const [word, setWord] = useState("");
    const [displayWord, setDisplayWord] = useState("");
    const [currentIndex, setCurrentIndex] = useState(0);
    const [replayIndex, setReplayIndex] = useState(null);
    const [playing, setPlaying] = useState(false);
    const [loop, setLoop] = useState(false);
    const [playbackKey, setPlaybackKey] = useState(0);
    const characters = useMemo(() => Array.from(displayWord), [displayWord]);
    const boardRef = useRef(null);
    const probeRef = useRef(null);
    const [metrics, setMetrics] = useState({ height: 0, width: 0 });

    // The board's rules and glyph size come from CSS (a clamp on the viewport),
    // so measure them from a hidden probe instead of duplicating the formula.
    useEffect(() => {
        const update = () => {
            const probe = probeRef.current;
            if (!probe) return;
            const next = {
                height: probe.offsetHeight,
                width: probe.clientWidth,
            };
            setMetrics((current) =>
                current.height === next.height && current.width === next.width
                    ? current
                    : next,
            );
        };
        update();
        const observer = new ResizeObserver(update);
        if (boardRef.current) observer.observe(boardRef.current);
        if (probeRef.current) observer.observe(probeRef.current);
        return () => observer.disconnect();
    }, []);

    // Words share a line while they fit; when they do not, the next word starts
    // a new line of rules. One line is always kept so the rules stay visible.
    const lines = useMemo(() => {
        const items = characters.map((character, index) => {
            const glyph = glyphFor(character);
            const room =
                index > 0
                    ? tailRoomBefore(glyphFor(characters[index - 1]), glyph)
                    : 0;
            return {
                character,
                index,
                room,
                width:
                    characterWidth(character, metrics.height) +
                    (metrics.height * room) / VIEWBOX_HEIGHT,
            };
        });
        if (metrics.width <= 0) return [items];
        const wrapped = wrapIntoLines(items, metrics.width);
        return wrapped.length ? wrapped : [[]];
    }, [characters, metrics]);

    useEffect(() => {
        if (!playing || characters.length === 0) return undefined;

        if (replayIndex !== null) {
            const replayTimer = window.setTimeout(
                () => setReplayIndex(null),
                letterDuration(characters[replayIndex]),
            );
            return () => window.clearTimeout(replayTimer);
        }

        if (currentIndex >= characters.length) {
            if (loop) {
                setCurrentIndex(0);
                setPlaybackKey((key) => key + 1);
            } else {
                setPlaying(false);
            }
            return undefined;
        }

        const delay =
            characters[currentIndex] === " "
                ? SPACE_DURATION
                : letterDuration(characters[currentIndex]);
        const timer = window.setTimeout(
            () => setCurrentIndex((index) => index + 1),
            delay,
        );
        return () => window.clearTimeout(timer);
    }, [characters, currentIndex, loop, playing, replayIndex]);

    const sanitise = (value) => value.replace(SUPPORTED_PATTERN, "");

    const drawWord = (event) => {
        event.preventDefault();
        const nextWord = sanitise(word).trim();
        if (!nextWord) return;
        setDisplayWord(nextWord);
        setCurrentIndex(0);
        setReplayIndex(null);
        setPlaybackKey((key) => key + 1);
        setPlaying(true);
    };

    const replayLetter = (index) => {
        setReplayIndex(index);
        setPlaybackKey((key) => key + 1);
        setPlaying(true);
    };

    const redraw = () => {
        setCurrentIndex(0);
        setReplayIndex(null);
        setPlaybackKey((key) => key + 1);
        setPlaying(true);
    };

    return (
        <main className="handwriting-page">
            <section className="handwriting-shell">
                <form className="handwriting-form" onSubmit={drawWord}>
                    <label
                        className="visually-hidden"
                        htmlFor="handwriting-word"
                    >
                        Enter letters or a word
                    </label>
                    <input
                        id="handwriting-word"
                        value={word}
                        maxLength={28}
                        onChange={(event) =>
                            setWord(sanitise(event.target.value))
                        }
                        placeholder="Enter letters or a word"
                        autoComplete="off"
                        spellCheck="false"
                    />
                    <button
                        className="write-button"
                        type="submit"
                        aria-label="Write word"
                    >
                        Write
                    </button>
                </form>

                <div
                    className="handwriting-board"
                    aria-label={`Writing practice: ${displayWord}`}
                    ref={boardRef}
                >
                    <div
                        className="handwriting-probe"
                        aria-hidden="true"
                        ref={probeRef}
                    />
                    {lines.map((line, lineIndex) => (
                        <div
                            className="handwriting-line"
                            key={`line-${lineIndex}`}
                        >
                            <div className="guide-line guide-sky-top" />
                            <div className="guide-line guide-sky" />
                            <div className="guide-line guide-dirt" />
                            <div className="guide-line guide-dirt-bottom" />
                            <div className="letter-row">
                                {line.map((item) =>
                                    item.character === " " ? (
                                        <span
                                            className="word-space"
                                            key={`space-${item.index}`}
                                            aria-hidden="true"
                                        >
                                            &nbsp;
                                        </span>
                                    ) : (
                                        <Letter
                                            key={`${item.character}-${item.index}`}
                                            character={item.character}
                                            index={item.index}
                                            gapBefore={
                                                (metrics.height * item.room) /
                                                VIEWBOX_HEIGHT
                                            }
                                            currentIndex={currentIndex}
                                            replayIndex={replayIndex}
                                            playbackKey={playbackKey}
                                            playing={playing}
                                            onReplay={() =>
                                                replayLetter(item.index)
                                            }
                                        />
                                    ),
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                <footer
                    className={`handwriting-controls${displayWord ? "" : " handwriting-controls-idle"}`}
                    aria-hidden={displayWord ? undefined : "true"}
                >
                    <button
                        className="control-button primary-control"
                        type="button"
                        onClick={() => setPlaying((value) => !value)}
                        aria-label={
                            playing ? "Pause animation" : "Play animation"
                        }
                    >
                        {playing ? "Pause" : "Play"}
                    </button>
                    <button
                        className="control-button"
                        type="button"
                        onClick={redraw}
                    >
                        Redraw
                    </button>
                    <label className="loop-toggle">
                        <input
                            type="checkbox"
                            checked={loop}
                            onChange={(event) => setLoop(event.target.checked)}
                        />
                        <span>Loop</span>
                    </label>
                </footer>
            </section>
        </main>
    );
}
