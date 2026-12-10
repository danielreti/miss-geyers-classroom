import "./CloudConflictDialog.css";

/** Asks which copy to keep when the account and this device both changed. */
export default function CloudConflictDialog({ cloud, label }) {
    if (!cloud.conflict) return null;
    return (
        <div
            className="cloud-conflict"
            role="dialog"
            aria-modal="true"
            aria-label={`${label} conflict`}
        >
            <div className="cloud-conflict-card">
                <h3>Two copies of your {label}</h3>
                <p>
                    This account already has a different {label}. Which copy
                    should we keep? The other one is replaced.
                </p>
                <div className="cloud-conflict-actions">
                    <button
                        type="button"
                        className="cloud-conflict-btn"
                        onClick={cloud.keepRemote}
                    >
                        Keep the account copy
                    </button>
                    <button
                        type="button"
                        className="cloud-conflict-btn primary"
                        onClick={cloud.keepLocal}
                    >
                        Keep this device&rsquo;s copy
                    </button>
                </div>
            </div>
        </div>
    );
}
