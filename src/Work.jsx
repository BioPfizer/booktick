import { useState } from "react";
import {
  ArrowDownWideNarrow,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock3,
  Search,
  NotebookPen,
  ScanLine,
  Plus,
  Image,
  CircleCheck,
  StickyNote,
  X,
  QrCode,
} from "lucide-react";
import { day, dueLabel } from "./data";
import { Pal } from "./Dashboard";

const subjects = {
  English: ["Essay 1", "Essay 2", "Grammar", "Reading", "Spelling"],
  Mathematics: ["Workbook", "Practice", "Problem solving", "Revision"],
  Science: ["Experiment", "Workbook", "Project", "Revision"],
  "Bahasa Melayu": ["Karangan 1", "Karangan 2", "Tatabahasa", "Pemahaman"],
  Chinese: ["Composition", "Reading", "Writing", "Spelling"],
  History: ["Workbook", "Project", "Revision"],
  Geography: ["Map work", "Project", "Workbook"],
  Art: ["Drawing", "Painting", "Project"],
  Tamil: ["Writing", "Reading", "Spelling"],
};
const unique = (items) => [...new Set(items.filter(Boolean))];
export function context(a) {
  return [a.subject, a.category && a.title !== a.category ? a.category : null]
    .filter(Boolean)
    .join(" · ");
}
const summary = (a) => [a.subject, a.category || a.title].join(" · ");
function Choice({ label, name, value, options, onChange, placeholder }) {
  return (
    <label>
      {label}
      <select
        value={value}
        name={value === "+" ? undefined : name}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        required
      >
        <option value="" disabled>
          Choose
        </option>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
        <option value="+">+ Other</option>
      </select>
      {value === "+" && (
        <input
          name={name}
          maxLength="36"
          required
          aria-label={"New " + name}
          placeholder={placeholder}
        />
      )}
    </label>
  );
}
export function Fields({ cls, active }) {
  const [subject, setSubject] = useState(active?.subject || "English");
  const [category, setCategory] = useState("");
  const options = unique([
    ...Object.keys(subjects),
    ...cls.assignments.map((a) => a.subject),
  ]);
  const types = unique([
    ...(Object.hasOwn(subjects, subject) ? subjects[subject] : []),
    ...cls.assignments
      .filter((a) => a.subject === subject)
      .map((a) => a.category),
    "Worksheet",
    "Other practice",
  ]);
  return (
    <>
      <Choice
        label="Subject"
        name="subject"
        options={options}
        value={subject}
        onChange={(s) => {
          setSubject(s);
          setCategory("");
        }}
        placeholder="Subject name"
      />
      <Choice
        key={subject}
        label="Category"
        name="category"
        options={types}
        value={category}
        onChange={setCategory}
        placeholder="e.g. Essay 3"
      />
      <label>
        Title (optional)
        <input name="title" maxLength="65" placeholder="Topic or pages" />
      </label>
      <label>
        Due date
        <input type="date" name="due" defaultValue={day()} required />
      </label>
    </>
  );
}
export function HomeworkList({ cls, choose }) {
  const [subject, setSubject] = useState(""),
    [type, filter] = useState("");
  const subjects = unique(cls.assignments.map((a) => a.subject));
  const scoped = cls.assignments.filter(
    (a) => !subject || a.subject === subject,
  );
  const categories = unique(scoped.map((a) => a.category));
  const tasks = scoped.filter((a) => !type || a.category === type);
  if (!tasks.length)
    return (
      <div className="panel empty">
        <BookOpen />
        No homework yet
      </div>
    );
  return (
    <section className="panel list hw-list">
      {subjects.length > 0 && (
        <div className="hw-filters">
          <Select
            label="Subject filter"
            value={subject}
            set={(v) => {
              setSubject(v);
              filter("");
            }}
            choices={["All subjects", ...subjects]}
          />
          {subject && categories.length > 0 && (
            <Select
              label="Category filter"
              value={type}
              set={filter}
              choices={["All categories", ...categories]}
            />
          )}
        </div>
      )}
      {tasks.map((task) => (
        <button
          className="list-item"
          key={task.id}
          onClick={() => choose(task)}
        >
          <span className="tile">
            <BookOpen size={21} />
          </span>
          <span className="grow">
            <b>{task.title}</b>
            <small>
              {context(task)} · {dueLabel(task.due)}
            </small>
          </span>
          <span className="count">
            {Object.keys(task.records).length}/
            {
              cls.students.filter(
                (s) => !task.through || s.number <= task.through,
              ).length
            }
          </span>
          <ChevronRight size={18} />
        </button>
      ))}
    </section>
  );
}
function Select({ value, set, choices, label }) {
  return (
    <label className="filter">
      <span>{value || choices[0]}</span>
      <ChevronDown size={16} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        {choices.map((v, i) => (
          <option key={i} value={i ? v : ""}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );
}
export function followups(cls, today, mode) {
  const groups = [];
  for (const s of cls.students) {
    const tasks = [];
    for (const task of cls.assignments) {
      if (task.through && s.number > task.through) continue;
      const days = Math.round(
        (Date.parse(today) - Date.parse(task.due)) / 86400000,
      );
      const note = task.notes?.[s.id];
      if (
        mode === "Notes"
          ? note
          : !task.records[s.id] && (mode === "Overdue" ? days > 0 : days === 0)
      ) {
        tasks.push({ task, days, note });
      }
    }
    tasks.sort((a, b) => b.days - a.days);
    if (tasks.length) groups.push({ s, tasks });
  }
  return groups.sort(
    (a, b) =>
      b.tasks[0].days - a.tasks[0].days ||
      b.tasks.length - a.tasks.length ||
      a.s.number - b.s.number,
  );
}
export function Age({ days }) {
  return (
    <span
      className={
        "age " +
        (days >= 5 ? "hot" : days >= 2 ? "warm" : days === 1 ? "gold" : "now")
      }
    >
      <Clock3 size={15} />
      {days > 0 ? days + (days === 1 ? " day" : " days") : "Today"}
    </span>
  );
}
export function NoteMark({ note }) {
  return note?.photo ? (
    <Image size={19} />
  ) : note ? (
    <StickyNote size={19} />
  ) : (
    <NotebookPen size={19} />
  );
}
export function Home({ cls, today, open, showTask, mode, setMode }) {
  const [sort, setSort] = useState(""),
    [query, search] = useState(null);
  const modes = ["Overdue", "Due today", "Notes"];
  const all = modes.map((m) => followups(cls, today, m));
  const selected = all[modes.indexOf(mode)];
  const list = selected.filter(({ s }) =>
    (s.name + " " + s.code)
      .toLowerCase()
      .includes((query || "").trim().toLowerCase()),
  );
  if (sort === "Code") list.sort((a, b) => a.s.number - b.s.number);
  if (sort === "Most missing")
    list.sort((a, b) => b.tasks.length - a.tasks.length);
  const fresh = cls.assignments.length === 0;
  return (
    <>
      <section className="welcome">
        <div className="date">
          <CalendarDays size={17} />
          {new Date(today + "T12:00:00").toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </div>
        <h1>
          {fresh
            ? "Class ready"
            : mode === "Notes"
              ? "Class notes"
              : "Missing work"}
        </h1>
        <div className="actions">
          {!fresh && (
            <button className="primary" onClick={() => open("pickscan")}>
              <ScanLine />
              Scan
            </button>
          )}
          <button
            className={fresh ? "primary" : "white glass"}
            onClick={() => open("new")}
          >
            <Plus />
            New homework
          </button>
          {fresh && (
            <button className="white glass" onClick={() => open("labels")}>
              <QrCode />
              QR labels
            </button>
          )}
        </div>
        <svg className="trail" viewBox="0 0 500 150" aria-hidden="true">
          <path
            d="M12 125C99 163 220 71 159 46C109 27 121 162 303 78S427 58 490 43"
            stroke="white"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="7 10"
            fill="none"
          />
        </svg>
        <img src="./pip.webp" alt="" className="bird" />
      </section>
      {!fresh && (
        <section className="follow panel">
          <div className="bar">
            <div className="switch" aria-label="Show">
              {modes.map((m, i) => (
                <button
                  key={m}
                  aria-pressed={m === mode}
                  onClick={() => {
                    setMode(m);
                    search(null);
                    setSort("");
                  }}
                >
                  {m} <span>{all[i].length}</span>
                </button>
              ))}
            </div>
            <div className="utility">
              <button
                className={"round glass " + (query !== null ? "active" : "")}
                aria-label="Find student"
                onClick={() => search(query === null ? "" : null)}
              >
                <Search size={20} />
              </button>
              <label className="round glass">
                <ArrowDownWideNarrow size={21} />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  aria-label="Sort students"
                >
                  <option value="">Oldest first</option>
                  <option>Code</option>
                  {mode !== "Notes" && <option>Most missing</option>}
                </select>
              </label>
            </div>
          </div>
          {query !== null && (
            <label className="quick-search">
              <Search size={19} />
              <input
                autoFocus
                type="search"
                aria-label="Search students"
                placeholder="Name or code"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              <button onClick={() => search(null)} aria-label="Close search">
                <X size={18} />
              </button>
            </label>
          )}
          {!list.length && (
            <div className="empty">
              <CircleCheck />
              {query
                ? "No match"
                : mode === "Notes"
                  ? "No notes yet"
                  : mode === "Overdue"
                    ? "Nothing overdue"
                    : "All caught up"}
            </div>
          )}
          {list.length > 0 && (
            <div className="follow-grid follow-head">
              <span>Student</span>
              <span>Homework</span>
              <span>
                {mode === "Notes"
                  ? "Note"
                  : mode === "Overdue"
                    ? "Overdue"
                    : "Due"}
              </span>
              <span />
            </div>
          )}
          {list.map(({ s, tasks }) => {
            const { task, days, note } = tasks[0];
            return (
              <button
                className="follow-grid follow-row"
                key={s.id}
                onClick={() =>
                  showTask(
                    s.id,
                    task,
                    tasks.length > 1
                      ? "pending"
                      : mode === "Notes"
                        ? "note"
                        : "review",
                  )
                }
              >
                <span className="identity">
                  <Pal student={s} />
                  <b>{s.name}</b>
                </span>
                <span className="hw-preview">
                  <span>{summary(task)}</span>
                  {tasks.length > 1 && <em>+{tasks.length - 1}</em>}
                  {note && mode !== "Notes" && <NoteMark note={note} />}
                </span>
                {mode === "Notes" ? (
                  <span className="note-preview">
                    <NoteMark note={note} />
                    <span>{note.text || "Photo"}</span>
                  </span>
                ) : (
                  <Age days={days} />
                )}
                <ChevronRight size={19} />
              </button>
            );
          })}
        </section>
      )}
    </>
  );
}
