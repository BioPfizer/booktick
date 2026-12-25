import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarDays,
  Check,
  Clock3,
  ScanLine,
  Sparkles,
  Star,
  StickyNote,
  Undo2,
  X,
} from "lucide-react";
import { Note } from "./Note";
import "./review.css";

const choices = {
  submitted: {
    label: "Submitted",
    chops: 1,
    arrow: ArrowLeft,
    direction: "left",
  },
  completed: { label: "Completed", chops: 1, arrow: ArrowUp, direction: "up" },
  correct: {
    label: "All correct",
    chops: 2,
    arrow: ArrowRight,
    direction: "right",
  },
};

const keyboardChoices = {
  ArrowLeft: "submitted",
  ArrowUp: "completed",
  ArrowRight: "correct",
};

const confetti = [
  [-104, -36, -45, "#f8a44f"],
  [-83, 27, 55, "#39bd8e"],
  [-69, -67, 35, "#0692f6"],
  [-42, -82, -38, "#f78ea8"],
  [19, -78, 37, "#39bd8e"],
  [54, -69, -45, "#f8a44f"],
  [88, -45, 54, "#a485fb"],
  [102, 18, -26, "#0692f6"],
  [66, 51, 26, "#f78ea8"],
];

function localDay(date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

function dueLabel(due) {
  const [year, month, day] = due.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
  }).format(new Date(year, month - 1, day));
}

function chopsLabel(count) {
  return `${count} ${count === 1 ? "chop" : "chops"}`;
}

function extraChopsLabel(choice, stamped) {
  const extra = choice.chops - stamped;
  if (extra <= 0) return "Stamped";
  return stamped
    ? `${extra} more ${extra === 1 ? "chop" : "chops"}`
    : `+${chopsLabel(extra)}`;
}

function chopBalance(record) {
  return record
    ? Math.max(0, choices[record.status].chops - (record.stamped ?? 0))
    : 0;
}

function swipeChoice(x, y, threshold) {
  if (Math.abs(x) >= Math.abs(y) && Math.abs(x) >= threshold) {
    return x > 0 ? "correct" : "submitted";
  }
  return y <= -threshold ? "completed" : null;
}

export function Review({
  student,
  assignment,
  record,
  onSave,
  onClose,
  onNext,
  avatar,
  note,
  onNote,
}) {
  const [showResult, setShowResult] = useState(() => chopBalance(record) > 0);
  const [lateOverride, setLateOverride] = useState(null);
  const [undo, setUndo] = useState(null);
  const [drag, setDrag] = useState(null);
  const [stampConfirmed, setStampConfirmed] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const pointer = useRef(null);
  const dialog = useRef(null);
  const owed = chopBalance(record);
  const stamped = record?.stamped ?? 0;
  const result = record ? choices[record.status] : null;
  const late =
    record?.late ?? lateOverride ?? localDay(new Date()) > assignment.due;
  const direction = drag ? swipeChoice(drag.x, drag.y, 24) : null;
  const hasNote = Boolean(note?.text || note?.photo);

  useLayoutEffect(() => {
    const previousFocus = document.activeElement;
    dialog.current?.focus({ preventScroll: true });
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  function choose(status) {
    const now = new Date();
    if (status !== record?.status) {
      setUndo({ record: record ?? null, lateOverride, showResult });
      onSave({
        status,
        late: record?.late ?? lateOverride ?? localDay(now) > assignment.due,
        received: record?.received ?? now.toISOString(),
        stamped,
      });
    }
    setStampConfirmed(false);
    setShowResult(true);
    dialog.current?.focus({ preventScroll: true });
  }

  function toggleLate() {
    if (record) {
      onSave({ ...record, late: !late });
    } else {
      setLateOverride(!late);
    }
  }

  function restore() {
    if (!undo) return;
    onSave(undo.record);
    setLateOverride(undo.lateOverride);
    setShowResult(undo.showResult);
    setUndo(null);
    setStampConfirmed(false);
    dialog.current?.focus({ preventScroll: true });
  }

  function markMissing() {
    setUndo({ record: record ?? null, lateOverride, showResult });
    onSave(null);
    setShowResult(true);
    setStampConfirmed(false);
    dialog.current?.focus({ preventScroll: true });
  }

  function stamp() {
    if (!record || owed === 0) return;
    onSave({ ...record, stamped: stamped + owed });
    setUndo(null);
    setStampConfirmed(true);
    dialog.current?.focus({ preventScroll: true });
  }

  function handleKey(event) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
      return;
    }
    if (!showResult && keyboardChoices[event.key]) {
      event.preventDefault();
      choose(keyboardChoices[event.key]);
    }
    if (event.key !== "Tab") return;
    const buttons = dialog.current.querySelectorAll("button:not([disabled])");
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (
      event.shiftKey &&
      (document.activeElement === first ||
        document.activeElement === dialog.current)
    ) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;
    pointer.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ x: 0, y: 0 });
  }

  function moveDrag(event) {
    const start = pointer.current;
    if (start?.id !== event.pointerId) return;
    setDrag({ x: event.clientX - start.x, y: event.clientY - start.y });
  }

  function cancelDrag() {
    pointer.current = null;
    setDrag(null);
  }

  function endDrag(event) {
    const start = pointer.current;
    if (start?.id !== event.pointerId) return;
    const status = swipeChoice(
      event.clientX - start.x,
      event.clientY - start.y,
      48,
    );
    cancelDrag();
    if (status) choose(status);
  }

  function changeReview() {
    setShowResult(false);
    dialog.current?.focus({ preventScroll: true });
  }

  return createPortal(
    <div className="rv-backdrop">
      <section
        ref={dialog}
        className="rv-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rv-title"
        tabIndex={-1}
        onKeyDown={handleKey}
      >
        <header className="rv-header">
          <span className="rv-heading-icon">
            <BookOpen size={22} aria-hidden="true" />
          </span>
          <div className="rv-heading-text">
            <h2 id="rv-title">Review book</h2>
            <p>{assignment.title}</p>
          </div>
          <button
            className="rv-close"
            type="button"
            aria-label="Close review"
            onClick={onClose}
          >
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        <div className="rv-body">
          <div className="rv-meta">
            <span className="rv-due" title={assignment.subject}>
              <CalendarDays size={15} aria-hidden="true" /> Due{" "}
              {dueLabel(assignment.due)}
            </span>
            <div className="rv-meta-actions">
              <button
                type="button"
                className="rv-late"
                aria-label="Mark as late"
                aria-pressed={late}
                onClick={toggleLate}
              >
                <Clock3 size={15} aria-hidden="true" />{" "}
                {late ? "Late" : "On time"}
                <span className="rv-toggle" aria-hidden="true" />
              </button>
              {onNote && (
                <button
                  type="button"
                  className="rv-note"
                  aria-label={hasNote ? "Edit note" : "Add note"}
                  aria-haspopup="dialog"
                  onClick={() => setNoteOpen(true)}
                >
                  <StickyNote size={16} aria-hidden="true" /> Note
                  {hasNote && (
                    <span className="rv-note-dot" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>

          {showResult ? (
            <>
              <div className={`rv-result rv-${record?.status ?? "missing"}`}>
                <div className="rv-celebration" aria-hidden="true">
                  {owed > 0 &&
                    confetti.map(([x, y, spin, color], index) => (
                      <i
                        className="rv-confetti"
                        key={index}
                        style={{
                          "--rv-x": `${x}px`,
                          "--rv-y": `${y}px`,
                          "--rv-spin": `${spin}deg`,
                          "--rv-color": color,
                          "--rv-delay": `${index * 15}ms`,
                        }}
                      />
                    ))}
                  {result ? (
                    <div className="rv-seals">
                      {Array.from(
                        { length: owed || result.chops },
                        (_, index) => (
                          <span className="rv-seal" key={index}>
                            <Star
                              size={29}
                              fill="currentColor"
                              strokeWidth={2.5}
                            />
                          </span>
                        ),
                      )}
                    </div>
                  ) : (
                    <span className="rv-missing-icon">
                      <BookOpen size={30} />
                    </span>
                  )}
                </div>
                <div role="status" aria-live="polite">
                  <p className="rv-result-student">{student.name}</p>
                  <h3>{result?.label ?? "Marked missing"}</h3>
                  {result && (
                    <p>
                      {owed > 0
                        ? `Give ${chopsLabel(owed)} in the book.`
                        : stampConfirmed
                          ? "Chops confirmed."
                          : "Chops already confirmed."}
                    </p>
                  )}
                </div>
              </div>

              <div className="rv-actions">
                {owed > 0 && (
                  <button className="rv-primary" type="button" onClick={stamp}>
                    <Check size={20} aria-hidden="true" /> Confirm{" "}
                    {chopsLabel(owed)} given
                  </button>
                )}
                <button
                  className={owed ? "rv-secondary" : "rv-primary"}
                  type="button"
                  onClick={onNext}
                >
                  <ScanLine size={20} aria-hidden="true" /> Scan next
                </button>
              </div>
              <div className="rv-result-links">
                {undo && (
                  <button
                    className="rv-text-button"
                    type="button"
                    onClick={restore}
                  >
                    <Undo2 size={16} aria-hidden="true" /> Undo
                  </button>
                )}
                <button
                  className="rv-text-button"
                  type="button"
                  onClick={changeReview}
                >
                  Change review
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="rv-drag-area">
                <div
                  className={`rv-swiper ${drag ? "rv-dragging" : ""} ${direction ? `rv-${direction}` : ""}`}
                  style={
                    drag
                      ? {
                          "--rv-drag-x": `${Math.max(-82, Math.min(82, drag.x * 0.6))}px`,
                          "--rv-drag-y": `${Math.max(-52, Math.min(25, drag.y * 0.5))}px`,
                          "--rv-drag-rotation": `${Math.max(-10, Math.min(10, drag.x / 14))}deg`,
                        }
                      : undefined
                  }
                  onPointerDown={startDrag}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={cancelDrag}
                  onLostPointerCapture={cancelDrag}
                >
                  <Sparkles
                    className="rv-sparkle rv-sparkle-left"
                    size={25}
                    aria-hidden="true"
                  />
                  <Star
                    className="rv-sparkle rv-sparkle-right"
                    size={21}
                    aria-hidden="true"
                  />
                  <span className="rv-avatar">
                    {avatar ? (
                      <img src={avatar} alt="" draggable="false" />
                    ) : (
                      student.name.trim().slice(0, 1)
                    )}
                  </span>
                  <h3>{student.name}</h3>
                  <p>
                    {direction
                      ? choices[direction].label
                      : result
                        ? `Recorded as ${result.label.toLowerCase()}`
                        : "Swipe the card or choose below"}
                  </p>
                </div>
              </div>

              <div className="rv-choices" aria-label="Review outcomes">
                {Object.entries(choices).map(([status, choice]) => {
                  const Arrow = choice.arrow;
                  return (
                    <button
                      className={`rv-choice rv-${status}`}
                      key={status}
                      type="button"
                      aria-keyshortcuts={`Arrow${choice.direction[0].toUpperCase()}${choice.direction.slice(1)}`}
                      title={`Swipe ${choice.direction}`}
                      onClick={() => choose(status)}
                    >
                      <span className="rv-arrow">
                        <Arrow size={19} strokeWidth={3} aria-hidden="true" />
                      </span>
                      <strong>{choice.label}</strong>
                      <span>{extraChopsLabel(choice, stamped)}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rv-review-links">
                {stamped === 0 && (
                  <button
                    className="rv-text-button"
                    type="button"
                    onClick={markMissing}
                  >
                    Mark missing
                  </button>
                )}
                <button
                  className="rv-text-button"
                  type="button"
                  onClick={onNext}
                >
                  <ScanLine size={17} aria-hidden="true" /> Back to scanner
                </button>
              </div>
            </>
          )}
        </div>
      </section>
      {noteOpen && (
        <Note
          note={note}
          onSave={onNote}
          onClose={() => setNoteOpen(false)}
          student={student}
          assignment={assignment}
        />
      )}
    </div>,
    document.body,
  );
}
