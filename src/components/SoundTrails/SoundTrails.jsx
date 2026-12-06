import { useEffect, useRef } from "react";
import "./SoundTrails.css";
import { initSoundTrails } from "./SoundTrails.logic.js";

export default function SoundTrails() {
    const rootRef = useRef(null);

    useEffect(() => initSoundTrails(rootRef.current), []);

    return (
        <main className="sound-trails-page">
            <div className="wrap" ref={rootRef} />
        </main>
    );
}
