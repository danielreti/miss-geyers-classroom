import { useRef } from "react";
import "./Widgets.css";

// Widgets live in world coordinates: this frame positions itself inside the
// board's transformed widget layer and converts pointer deltas back to world
// units, so a widget keeps its place while the board pans and zooms.
//
// Clicking the pencil switches the widget into edit mode: the body drags the
// widget, a corner handle resizes it and a delete button appears. Clicking the
// pencil again (now a tick) returns to normal mode, where the widget's own
// controls are interactive instead.

const FrameIcon = ({ size = 14, children }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
    >
        {children}
    </svg>
);

export default function WidgetFrame({
    widget,
    editing,
    getScale,
    onToggleEdit,
    onDelete,
    onRaise,
    onGestureStart,
    onGestureEnd,
    onMoveTo,
    onResize,
    children,
}) {
    const dragRef = useRef(null);
    const resizeRef = useRef(null);

    const startDrag = (event) => {
        const target = event.target;
        const onControl =
            target instanceof HTMLElement &&
            target.closest("button, input, select, textarea") !== null;
        if (!onControl) onRaise();
        if (!editing || onControl || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
            pointerId: event.pointerId,
            pointerX: event.clientX,
            pointerY: event.clientY,
            startX: widget.x,
            startY: widget.y,
        };
        onGestureStart();
    };

    const dragMove = (event) => {
        const drag = dragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) return;
        const scale = getScale();
        // Report the raw position from the gesture start; the parent snaps it,
        // so the snap can never feed back into the drag and cause drift.
        onMoveTo(
            drag.startX + (event.clientX - drag.pointerX) / scale,
            drag.startY + (event.clientY - drag.pointerY) / scale,
        );
    };

    const endDrag = (event) => {
        if (!dragRef.current || dragRef.current.pointerId !== event.pointerId) {
            return;
        }
        dragRef.current = null;
        onGestureEnd();
    };

    const startResize = (event) => {
        if (!editing || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        resizeRef.current = {
            pointerId: event.pointerId,
            x: event.clientX,
            y: event.clientY,
        };
        onGestureStart();
    };

    const resizeMove = (event) => {
        const resize = resizeRef.current;
        if (!resize || resize.pointerId !== event.pointerId) return;
        const scale = getScale();
        const dw = (event.clientX - resize.x) / scale;
        const dh = (event.clientY - resize.y) / scale;
        resize.x = event.clientX;
        resize.y = event.clientY;
        onResize(dw, dh);
    };

    const endResize = (event) => {
        if (
            !resizeRef.current ||
            resizeRef.current.pointerId !== event.pointerId
        ) {
            return;
        }
        resizeRef.current = null;
        onGestureEnd();
    };

    return (
        <div
            className={`whiteboard-widget${editing ? " editing" : ""}`}
            style={{
                left: widget.x,
                top: widget.y,
                width: widget.width,
                height: widget.height,
            }}
            onPointerDown={startDrag}
            onPointerMove={dragMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
        >
            {/* The content sizes itself from the box via container units, so
                it stays sharp and reflows instead of being stretched. */}
            <div className="whiteboard-widget-content">{children}</div>

            <button
                type="button"
                className={`whiteboard-widget-pencil${editing ? " active" : ""}`}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                    event.stopPropagation();
                    onToggleEdit();
                }}
                aria-label={editing ? "Finish editing" : "Edit widget"}
                aria-pressed={editing}
                title={editing ? "Done — interact with the widget" : "Edit (move, resize, delete)"}
            >
                {editing ? (
                    <FrameIcon>
                        <path d="m5 13 4 4L19 7" />
                    </FrameIcon>
                ) : (
                    <FrameIcon>
                        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </FrameIcon>
                )}
            </button>

            {editing && (
                <>
                    <button
                        type="button"
                        className="whiteboard-widget-delete"
                        onPointerDown={(event) => event.stopPropagation()}
                        onClick={(event) => {
                            event.stopPropagation();
                            onDelete();
                        }}
                        aria-label="Delete widget"
                        title="Delete widget"
                    >
                        <FrameIcon>
                            <path d="M3 6h18" />
                            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
                            <path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        </FrameIcon>
                    </button>
                    <div
                        className="whiteboard-widget-resize"
                        onPointerDown={startResize}
                        onPointerMove={resizeMove}
                        onPointerUp={endResize}
                        onPointerCancel={endResize}
                        role="presentation"
                        title="Drag to resize"
                    />
                </>
            )}
        </div>
    );
}
