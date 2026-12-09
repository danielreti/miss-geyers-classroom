import { useEffect, useId, useMemo, useState } from "react";
import { glyphFor, GLYPHS, TRACED_GLYPHS } from "./masters";
import "./Handwriting.css";

// A traced glyph draws its ink out along its pen guides. Each guide is a dash
// pattern of one dash plus one gap spanning the path's whole length
// (pathLength="1"), so animating stroke-dashoffset from 1 to 0 reveals the ink
// in step with the pen. A soft round blur is composited over the hard reveal so
// the leading edge of the ink is the same width as the pen stroke, which keeps
// joins looking rounded while the strokes are still drawing.
const STROKE_DURATION = 0.55;
const STROKE_OVERLAP = 0.9;
const BLUR_GAIN = 1.45;
const SOFT_BLUR = 24;

const LETTER_DURATION = 650;
const SPACE_DURATION = 180;

const strokeCount = (character) => glyphFor(character)?.strokes.length ?? 0;

const letterDuration = (character) => {
    const count = strokeCount(character);
    if (!count) return LETTER_DURATION;
    return (
        Math.round(
            (STROKE_DURATION * (count - 1) * STROKE_OVERLAP + STROKE_DURATION) *
                1000,
        ) + 250
    );
};
/** Characters the board can render, used to sanitise the word input. */
const SUPPORTED_PATTERN = new RegExp(
    `[^${Array.from(GLYPHS.keys())
        .map((character) => character.replace(/[\\\]^-]/g, (match) => `\\${match}`))
        .join("")} ]`,
    "g",
);

function PenGlyph({ glyph, instanceId, drawKey }) {
    const maskId = `${instanceId}-mask`;
    const filterId = `${instanceId}-pen`;
    const traced = glyph.strokes.length > 0;

    return (
        <svg
            className="handwriting-glyph-svg"
            key={drawKey}
            viewBox={glyph.viewBox}
            aria-hidden="true"
        >
            <defs>
                {traced && (
                    <>
                        <filter
                            id={filterId}
                            x="-25%"
                            y="-25%"
                            width="150%"
                            height="150%"
                            colorInterpolationFilters="sRGB"
                        >
                            <feGaussianBlur
                                in="SourceGraphic"
                                stdDeviation={SOFT_BLUR}
                            />
                            <feComponentTransfer>
                                <feFuncA type="linear" slope={BLUR_GAIN} />
                            </feComponentTransfer>
                            <feComposite
                                in2="SourceGraphic"
                                operator="over"
                            />
                        </filter>
                        <mask
                            id={maskId}
                            maskUnits="userSpaceOnUse"
                            x={glyph.mask.x}
                            y={glyph.mask.y}
                            width={glyph.mask.width}
                            height={glyph.mask.height}
                        >
                            <g filter={`url(#${filterId})`}>
                                {glyph.strokes.map((stroke, strokeIndex) => (
                                    <path
                                        className="handwriting-pen-stroke"
                                        d={stroke.d}
                                        key={`${instanceId}-${strokeIndex}`}
                                        fill="none"
                                        stroke="#fff"
                                        strokeWidth={stroke.width}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        pathLength="1"
                                        strokeDasharray="1 1"
                                        strokeDashoffset="1"
                                        style={{
                                            "--stroke-delay": `${(
                                                strokeIndex *
                                                STROKE_DURATION *
                                                STROKE_OVERLAP
                                            ).toFixed(3)}s`,
                                            animationDuration: `${STROKE_DURATION}s`,
                                        }}
                                    />
                                ))}
                            </g>
                        </mask>
                    </>
                )}
            </defs>
            <g transform={glyph.transform}>
                <path
                    d={glyph.ink}
                    fill="currentColor"
                    mask={traced ? `url(#${maskId})` : undefined}
                />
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
    const instanceId = useId().replace(/:/g, "");
    const drawKey = `${playbackKey}-${index}`;

    return (
        <button
            className={`handwriting-letter ${status}${status === "drawing" && !playing ? " paused" : ""}`}
            type="button"
            onClick={onReplay}
            aria-label={`Replay the letter ${character}`}
            title={`Replay ${character}`}
        >
            {glyph ? (
                <PenGlyph
                    glyph={glyph}
                    instanceId={instanceId}
                    drawKey={drawKey}
                />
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

    const untraced = useMemo(
        () =>
            Array.from(new Set(Array.from(displayWord)))
                .filter(
                    (character) => character !== " " && strokeCount(character) === 0,
                )
                .join(" "),
        [displayWord],
    );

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
                >
                    <div className="guide-line guide-sky-top" />
                    <div className="guide-line guide-sky" />
                    <div className="guide-line guide-dirt" />
                    <div className="guide-line guide-dirt-bottom" />
                    <div className="letter-row">
                        {characters.map((character, index) =>
                            character === " " ? (
                                <span
                                    className="word-space"
                                    key={`space-${index}`}
                                    aria-hidden="true"
                                >
                                    &nbsp;
                                </span>
                            ) : (
                                <Letter
                                    key={`${character}-${index}`}
                                    character={character}
                                    index={index}
                                    currentIndex={currentIndex}
                                    replayIndex={replayIndex}
                                    playbackKey={playbackKey}
                                    playing={playing}
                                    onReplay={() => replayLetter(index)}
                                />
                            ),
                        )}
                    </div>
                </div>

                <p className="handwriting-status">
                    {untraced
                        ? `Not traced yet: ${untraced}. Those characters use the print font.`
                        : `${TRACED_GLYPHS.size} of ${GLYPHS.size} glyphs traced with pen strokes.`}
                </p>

                {displayWord && (
                    <footer className="handwriting-controls">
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
                                onChange={(event) =>
                                    setLoop(event.target.checked)
                                }
                            />
                            <span>Loop</span>
                        </label>
                    </footer>
                )}
            </section>
        </main>
    );
}
