import { useEffect, useRef, useState } from "react";
import "./SoundTrails.css";
import { initSoundTrails } from "./SoundTrails.logic.js";
import { useCloudDocument } from "../../sync/useCloudDocument.js";
import { readLocal } from "../../sync/sync.js";
import CloudConflictDialog from "../../sync/CloudConflictDialog.jsx";

const LOCAL_KEY = "soundtrails-v1";

export default function SoundTrails() {
    const rootRef = useRef(null);
    const [remoteSeed, setRemoteSeed] = useState(null);
    const { push } = useCloudDocument("soundtrails", {
        getLocal: () => readLocal(LOCAL_KEY),
        applyRemote: (json) => setRemoteSeed(json),
    });
    const cloud = { push };

    useEffect(() => {
        const cleanup = initSoundTrails(rootRef.current, {
            load: () => remoteSeed ?? readLocal(LOCAL_KEY),
            save: (key, value) => {
                try {
                    localStorage.setItem(key, value);
                } catch {
                    // storage off — the cloud copy still gets the update
                }
                push(value);
            },
        });
        return cleanup;
    }, [remoteSeed, push]);

    return (
        <main className="sound-trails-page">
            <div className="wrap" ref={rootRef} />
            <CloudConflictDialog cloud={cloud} label="Sound Trails progress" />
        </main>
    );
}
