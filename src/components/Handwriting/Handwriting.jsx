import { useEffect, useMemo, useState } from "react";
import "./Handwriting.css";

const LETTER_DURATION = 650;
const HANDWRITTEN_GLYPHS = {
    A: {
        viewBox: "0 70.6 7.5 1",
        strokes: [
            { d: "m 5.1609016,62.020185 -4.44597151,9.85263 v 0 l 0.0223414,0.02233", width: 0.45 },
            { d: "m 5.1609016,62.087209 1.6309342,9.740924", width: 0.45 },
            { d: "m 3.1948437,66.399131 2.7033294,-0.08937", width: 0.45 },
        ],
    },
    B: {
        viewBox: "0 60 8 13",
        transform: "translate(-8 0)",
        strokes: [
            { d: "M 9.7630849,61.864467 8.91,71.627552", width: 0.765 },
            {
                d: "m 9.8262764,61.864468 c 0,0 1.2229446,-0.183753 1.8325536,-0.126386 0.661257,0.06223 1.33581,0.203494 1.92734,0.505531 0.339885,0.173546 0.665418,0.414352 0.884682,0.726704 0.199043,0.283546 0.305377,0.464699 0.347553,0.979467 0.05331,0.650631 -0.04169,0.964344 -0.315958,1.327021 -0.247424,0.327183 -0.821489,0.505531 -1.074255,0.600318 -0.252766,0.09479 -0.623364,0.276702 -0.947873,0.37915 -0.526196,0.166121 -1.611383,0.379148 -1.611383,0.379148 l -1.3270213,0.0316 1.2638303,-0.0316 1.895744,0.221171 c 0,0 0.809401,0.275984 1.137447,0.537128 0.346172,0.275574 0.696122,0.618326 0.82149,1.042659 0.128871,0.436188 0.06697,0.946932 -0.126383,1.358617 -0.221608,0.471855 -0.66698,0.824518 -1.105851,1.105853 -0.510577,0.327301 -1.116853,0.488667 -1.70617,0.631915 -0.587716,0.142859 -1.611384,0.252764 -1.8009584,0.22117 -0.1895745,-0.03159 -0.8530849,-0.09478 -0.8530849,-0.09478 h -0.126383",
                width: 0.7,
            },
        ],
    },
    C: {
        viewBox: "0 60 8 13",
        transform: "translate(-17 0)",
        strokes: [
            {
                d: "m 23.222872,62.496382 c 0,0 -1.253047,-0.582574 -1.92734,-0.631915 -0.618211,-0.04524 -1.298421,0.0014 -1.832553,0.315957 -0.593858,0.349711 -0.950953,1.014473 -1.295426,1.611384 -0.451649,0.782627 -0.792311,1.643656 -0.979468,2.52766 -0.229307,1.083096 -0.281365,2.217345 -0.157979,3.317552 0.06578,0.58658 0.07242,1.27352 0.473936,1.706171 0.571077,0.615357 1.530934,0.889109 2.369681,0.853085 0.72976,-0.03134 1.470066,-0.403787 1.990532,-0.916278 0.399432,-0.393311 0.726702,-1.516594 0.726702,-1.516594",
                width: 0.765,
            },
        ],
    },
    D: {
        viewBox: "0 60 8 13",
        transform: "translate(-24 0)",
        strokes: [
            {
                d: "m 24.992234,71.880319 0.947872,-10.079043 c 0,0 1.28239,-0.09029 1.895745,0.06319 0.694524,0.17379 1.386611,0.478641 1.927341,0.947873 0.423609,0.367597 0.735901,0.870943 0.947872,1.390212 0.226427,0.554682 0.295163,1.170606 0.315957,1.769362 0.0239,0.688118 -0.04001,1.38945 -0.22117,2.053723 -0.16122,0.591165 -0.409634,1.170688 -0.758298,1.674575 -0.440702,0.636901 -0.998549,1.21336 -1.642978,1.642979 -0.322215,0.21481 -0.695965,0.359507 -1.074256,0.44234 -0.76195,0.16684 -2.338085,0.09479 -2.338085,0.09479 z",
                width: 0.765,
            },
        ],
    },
};

const letterDuration = (character) => {
    const strokeCount = HANDWRITTEN_GLYPHS[character]?.strokes.length;
    return strokeCount
        ? LETTER_DURATION + (strokeCount - 1) * 480 + 250
        : LETTER_DURATION;
};

function Letter({
    character,
    index,
    currentIndex,
    replayIndex,
    playbackKey,
    playing,
    onReplay,
}) {
    const status =
        replayIndex === index
            ? "drawing"
            : index < currentIndex
              ? "complete"
              : index === currentIndex
                ? "drawing"
                : "waiting";

    return (
        <button
            className={`handwriting-letter ${status}${status === "drawing" && !playing ? " paused" : ""}`}
            type="button"
            onClick={onReplay}
            aria-label={`Replay the letter ${character}`}
            title={`Replay ${character}`}
        >
            {HANDWRITTEN_GLYPHS[character] ? (
                <svg
                    className="handwriting-glyph-svg"
                    key={playbackKey}
                    viewBox={HANDWRITTEN_GLYPHS[character].viewBox}
                    aria-hidden="true"
                >
                    <g transform={HANDWRITTEN_GLYPHS[character].transform}>
                        {HANDWRITTEN_GLYPHS[character].strokes.map(
                            (stroke, strokeIndex) => (
                                <path
                                    className="handwriting-stroke"
                                    d={stroke.d}
                                    key={stroke.d}
                                    pathLength="1"
                                    strokeWidth={stroke.width}
                                    style={{
                                        strokeWidth: stroke.width,
                                        "--stroke-delay": `${strokeIndex * 0.48}s`,
                                    }}
                                />
                            ),
                        )}
                    </g>
                </svg>
            ) : (
                <span className="handwriting-glyph" key={playbackKey}>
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
                ? 180
                : letterDuration(characters[currentIndex]);
        const timer = window.setTimeout(
            () => setCurrentIndex((index) => index + 1),
            delay,
        );
        return () => window.clearTimeout(timer);
    }, [characters, currentIndex, loop, playing, replayIndex]);

    const drawWord = (event) => {
        event.preventDefault();
        const nextWord = word.trim();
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
                            setWord(
                                event.target.value.replace(/[^a-zA-Z ]/g, ""),
                            )
                        }
                        placeholder="Enter letters or a word"
                        autoComplete="off"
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
