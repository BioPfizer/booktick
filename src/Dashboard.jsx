import { useState } from "react";
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock3,
  Minus,
  Plus,
  ScanLine,
  Search,
  SlidersHorizontal,
  Star,
  X,
  School,
  UsersRound,
  Stamp,
  ListChecks,
} from "lucide-react";
import { dueLabel, earned, pending, pretty } from "./data";

export const url = (s) => "./pal" + s.avatar + ".webp";
export function Pal({ student: s }) {
  return (
    <span className={"pal color" + (s.avatar % 6)}>
      <img src={url(s)} alt="" />
    </span>
  );
}
function Sky() {
  return (
    <div className="sky" aria-hidden="true">
      <svg
        className="scenery"
        viewBox="0 0 1160 235"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="cloud" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="white" />
            <stop offset="1" stopColor="#edfaff" />
          </linearGradient>
        </defs>
        <g fill="white" opacity=".37">
          <path d="M1080 70a19 19 0 0 1 22-17 35 35 0 0 1 68-4v21Z" />
          <path d="M470 54a14 14 0 0 1 17-13 20 20 0 0 1 39 2 12 12 0 0 1 16 11Z" />
        </g>
        <path
          fill="#fff"
          opacity=".45"
          d="M420 246Q451 198 509 210Q532 165 583 182Q626 111 692 166Q760 145 791 224L888 244H420M928 246Q977 136 1033 160Q1055 96 1115 133Q1130 105 1175 106V246"
        />
        <path
          fill="url(#cloud)"
          opacity=".86"
          d="M540 245Q578 189 631 205Q652 163 700 181Q743 133 796 203Q831 184 877 224Q894 194 943 204Q988 151 1034 197Q1076 145 1125 172Q1134 137 1170 139V245Z"
        />
        <path
          stroke="white"
          strokeWidth="2.6"
          strokeDasharray="7 8"
          strokeLinecap="round"
          fill="none"
          opacity=".92"
          d="M449 175C530 192 643 128 607 91C572 58 538 175 712 119M979 130Q1087 125 1096 40"
        />
      </svg>
      <img className="mascot" src="./pip.webp" alt="" />
    </div>
  );
}
export function Banner({ a, open, hasStudents }) {
  return (
    <section className="banner">
      <Sky />
      {a ? (
        <>
          <div className="meta">
            <span>
              <BookOpen size={17} />
              {a.subject}
            </span>
            <span title={pretty(a.due)}>
              <CalendarDays size={17} />
              {dueLabel(a.due)}
            </span>
          </div>
          <h1>
            <button
              className="assignment"
              title="Switch homework"
              onClick={() => open("choose")}
            >
              <span>{a.title}</span>
              <ChevronDown strokeWidth={3} />
            </button>
          </h1>
          <div className="actions">
            <button
              className="primary scan"
              onClick={() => open(hasStudents ? "scan" : "add")}
            >
              <ScanLine />
              {hasStudents ? "Scan homework" : "Add students"}
            </button>
            <button className="white" onClick={() => open("new")}>
              <Plus />
              New homework
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="meta">
            <span>
              <School size={18} />
              Classroom ready
            </span>
          </div>
          <h1>Let’s collect some books!</h1>
          <div className="actions">
            <button className="primary" onClick={() => open("new")}>
              <Plus />
              New homework
            </button>
            <button className="white" onClick={() => open("labels")}>
              <UsersRound />
              QR labels
            </button>
          </div>
        </>
      )}
    </section>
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
      s.name.toLowerCase().includes(query.trim().toLowerCase()) &&
      match(filter, a.records[s.id]),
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
                <b>{s.name}</b>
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
            Show students waiting for a physical chop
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
