import { useState } from "react";
import {
  StickyNote,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock3,
  Minus,
  Search,
  SlidersHorizontal,
  Star,
  Stamp,
  ListChecks,
} from "lucide-react";
import { earned, pending } from "./data";

export const url = (s) => "./pal" + s.avatar + ".webp";
export function Pal({ student: s }) {
  return (
    <span className={"pal color" + (s.avatar % 6)}>
      <img src={url(s)} alt="" />
    </span>
  );
}
const modes = {
  all: "All students",
  submitted: "Submitted",
  missing: "Missing",
  late: "Late",
  correct: "All correct",
  completed: "Completed",
  unreviewed: "Awaiting review",
  owed: "Chops to give",
  rewarded: "Chops earned",
};
const match = (key, r) =>
  ({
    all: true,
    submitted: !!r,
    missing: !r,
    late: r?.late,
    correct: r?.status === "correct",
    completed: r?.status === "completed",
    unreviewed: r?.status === "submitted",
    owed: pending(r) > 0,
    rewarded: !!r,
  })[key];
export function Status({ r }) {
  const [label, Icon] = {
    submitted: ["Submitted", Check],
    correct: ["All correct", Star],
    completed: ["Completed", CircleCheck],
    missing: ["Missing", Minus],
  }[r?.status || "missing"];
  return (
    <span className={"badge " + (r?.status || "missing")}>
      <Icon
        size={15}
        fill={r?.status === "correct" ? "currentColor" : "none"}
      />
      {label}
    </span>
  );
}
export function Seals({ r }) {
  return (
    <span
      className="seals"
      aria-label={earned(r) + " chops earned, " + pending(r) + " to give"}
      title={earned(r) + " earned · " + pending(r) + " to give"}
    >
      {[0, 1].map((i) => (
        <span key={i} className={"seal " + (earned(r) > i ? "lit" : "")}>
          <Star size={14} strokeWidth={2.6} fill="currentColor" />
        </span>
      ))}
      {pending(r) > 0 && <i />}
    </span>
  );
}
export function Checklist({ cls, a, review }) {
  const [filter, change] = useState("all"),
    [query, search] = useState("");
  const records = cls.students.map((s) => a.records[s.id]).filter(Boolean);
  const stats = [
    ["submitted", records.length],
    ["missing", cls.students.length - records.length],
    ["late", records.filter((r) => r.late).length],
    ["rewarded", records.reduce((n, r) => n + earned(r), 0)],
  ];
  const list = cls.students.filter(
    (s) =>
      (s.name + " " + s.code)
        .toLowerCase()
        .includes(query.trim().toLowerCase()) && match(filter, a.records[s.id]),
  );
  return (
    <>
      <section className="stats" aria-label="Homework totals">
        {stats.map(([key, n], i) => (
          <button
            onClick={() => {
              change(key === filter ? "all" : key);
              search("");
            }}
            aria-pressed={filter === key}
            key={key}
            className={"stat stat" + i}
          >
            <span className="stat-icon">
              <img src={"./stat" + i + ".webp"} alt="" />
            </span>
            <span>
              <span className="caption">{modes[key]}</span>
              <strong>
                {n}
                {!i && <small> / {cls.students.length}</small>}
              </strong>
            </span>
          </button>
        ))}
      </section>
      <section className="panel">
        <div className="panel-top">
          <h2>Student checklist</h2>
          <div className="tools">
            <label className="search">
              <Search size={19} />
              <input
                type="search"
                placeholder="Search students"
                aria-label="Search students"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <label className={"filter " + (filter !== "all" ? "selected" : "")}>
              <SlidersHorizontal size={17} />
              <span>{modes[filter]}</span>
              <ChevronDown size={16} />
              <select
                aria-label="Filter students"
                value={filter}
                onChange={(e) => change(e.target.value)}
              >
                {Object.entries(modes).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <div className="table-head grid">
          <span>Student</span>
          <span>Status</span>
          <span>Timing</span>
          <span>Chops</span>
          <span />
        </div>
        {list.map((s) => {
          const r = a.records[s.id];
          return (
            <button
              key={s.id}
              className="grid student-row"
              onClick={() => review(s.id)}
            >
              <span className="identity">
                <Pal student={s} />
                <b>
                  {s.name}
                  {a.notes?.[s.id] && (
                    <StickyNote size={16} className="has-note" />
                  )}
                </b>
              </span>
              <span>
                <Status r={r} />
              </span>
              <span
                title={r ? new Date(r.received).toLocaleString() : undefined}
                className={"timing " + (r?.late ? "late" : "")}
              >
                {!r ? (
                  "—"
                ) : r.late ? (
                  <>
                    <Clock3 size={15} />
                    Late
                  </>
                ) : (
                  "On time"
                )}
              </span>
              <Seals r={r} />
              <span className="review-link">
                Review
                <ChevronRight size={17} strokeWidth={2.7} />
              </span>
            </button>
          );
        })}
        {!list.length && (
          <div className="empty">
            <ListChecks />
            No matching students
            <button
              className="link"
              onClick={() => {
                change("all");
                search("");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        {records.some((r) => pending(r)) && (
          <button
            className="footnote"
            onClick={() => {
              change("owed");
              search("");
            }}
          >
            <i />
            Chops to give
          </button>
        )}
      </section>
    </>
  );
}
export function Progress({ cls, inspect }) {
  const total = cls.assignments.length;
  return (
    <section className="panel">
      <div className="panel-top">
        <h2>Class progress</h2>
        <span>
          {total} homework {total === 1 ? "set" : "sets"}
        </span>
      </div>
      <div className="pgrid table-head">
        <span>Student</span>
        <span>Submitted</span>
        <span>Late</span>
        <span>All correct</span>
        <span>Chops</span>
      </div>
      {cls.students.map((s) => {
        const total = cls.assignments.filter(
          (a) => !a.through || s.number <= a.through,
        ).length;
        const rs = cls.assignments.map((a) => a.records[s.id]).filter(Boolean);
        return (
          <button
            key={s.id}
            className="pgrid student-row"
            onClick={() => inspect(s.id)}
          >
            <span className="identity">
              <Pal student={s} />
              <b>{s.name}</b>
            </span>
            <span>
              {rs.length} / {total}
              <span className="meter">
                <i style={{ width: (100 * rs.length) / (total || 1) + "%" }} />
              </span>
            </span>
            <span>{rs.filter((r) => r.late).length}</span>
            <span>{rs.filter((r) => r.status === "correct").length}</span>
            <span className="inline">
              <Stamp size={17} />
              {rs.reduce((n, r) => n + earned(r), 0)}
            </span>
          </button>
        );
      })}
    </section>
  );
}
