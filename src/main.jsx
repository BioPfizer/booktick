import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  GraduationCap,
  LayoutGrid,
  LockKeyhole,
  Pencil,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Upload,
  UsersRound,
  X,
} from "lucide-react";
import "@fontsource-variable/nunito";
import "./styles.css";
import { Review } from "./Review";
import { Scanner, Labels } from "./Scanner";
import {
  Banner,
  Checklist,
  Progress,
  Pal,
  Status,
  Seals,
  url,
} from "./Dashboard";
import {
  id,
  day,
  newClass,
  sample,
  credentials,
  unlock,
  persist,
  downloadBackup,
  vault,
  demoKey,
  dueLabel,
} from "./data";

const tabs = [
  ["Dashboard", LayoutGrid],
  ["Homework", BookOpen],
  ["Students", UsersRound],
  ["Progress", ChartNoAxesColumn],
];
function Brand() {
  return (
    <span className="brand">
      <img src="./mark.svg" alt="" />
      Book<span>Tick</span>
    </span>
  );
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="modal-title">
          <h2>{title}</h2>
          <button className="x" aria-label="Close" onClick={close}>
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
function initial() {
  if (localStorage.getItem(vault)) return null;
  if (sessionStorage.getItem(demoKey))
    return JSON.parse(sessionStorage.getItem(demoKey));
  const data = sample();
  sessionStorage.setItem(demoKey, JSON.stringify(data));
  return data;
}
function App() {
  const [data, setData] = useState(initial);
  const [tab, setTab] = useState(0),
    [modal, open] = useState(""),
    [studentId, select] = useState("");
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [warning, warn] = useState("");
  const auth = useRef(null),
    writes = useRef(Promise.resolve()),
    liveScan = useRef(false);
  const cls = data?.classes.find((c) => c.id === data.active);
  const a = cls?.assignments.find((a) => a.id === cls.current);
  const student = cls?.students.find((s) => s.id === studentId);
  const close = () => {
    open("");
    fail("");
    liveScan.current = false;
  };
  function nav(t) {
    close();
    setTab(t);
    window.scrollTo(0, 0);
  }
  function update(next) {
    setData(next);
    const key = auth.current;
    writes.current = writes.current
      .then(() => persist(next, key))
      .then(() => warn(""))
      .catch(() =>
        warn("Save failed. Keep this tab open and free up browser storage."),
      );
  }
  function change(changes) {
    update({
      ...data,
      classes: data.classes.map((c) =>
        c === cls ? { ...cls, ...changes } : c,
      ),
    });
  }
  function choose(task) {
    change({ current: task.id });
    nav(0);
  }
  function review(s) {
    select(s);
    open("review");
  }
  function save(record) {
    const records = { ...a.records };
    if (record) records[studentId] = record;
    else delete records[studentId];
    change({
      assignments: cls.assignments.map((task) =>
        task === a ? { ...a, records } : task,
      ),
    });
  }
  async function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    fail("");
    const names = fields.names
      ?.split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names) {
      if (!names.length) return fail("Add at least one student.");
      const all = (modal === "add" ? cls.students.map((s) => s.name) : [])
        .concat(names)
        .map((n) => n.toLowerCase());
      if (new Set(all).size !== all.length)
        return fail(
          "A name appears twice. Add an initial to tell these students apart.",
        );
      if (names.some((n) => n.length > 65))
        return fail("Use up to 65 characters per student name.");
    }
    if (modal === "class") {
      const c = newClass(fields.name.trim(), names);
      if (!c.name) return fail("Enter a class name.");
      if (
        !data.demo &&
        data.classes.some(
          (prev) => prev.name.toLowerCase() === c.name.toLowerCase(),
        )
      )
        return fail("Choose a different class name.");
      if (data.demo) {
        if (fields.password !== fields.confirm)
          return fail("Passwords don’t match.");
        wait(true);
        try {
          const login = await credentials(fields.password);
          const next = { classes: [c], active: c.id };
          if (localStorage.getItem(vault)) throw Error();
          await persist(next, login);
          auth.current = login;
          setData(next);
        } catch {
          return fail(
            "Could not create workspace. Check browser storage and refresh.",
          );
        } finally {
          wait(false);
        }
      } else update({ ...data, classes: [...data.classes, c], active: c.id });
      nav(0);
    } else if (modal === "add") {
      change({
        students: [
          ...cls.students,
          ...names.map((name, i) => ({
            name,
            id: id(),
            avatar: (cls.students.length + i) % 12,
          })),
        ],
      });
      close();
    } else if (modal === "new") {
      const task = {
        id: id(),
        title: fields.title.trim(),
        subject: fields.subject.trim(),
        due: fields.due,
        records: {},
      };
      if (!task.title || !task.subject)
        return fail("Enter a title and subject.");
      change({ current: task.id, assignments: [task, ...cls.assignments] });
      nav(0);
    } else if (modal === "rename") {
      const name = fields.name.trim();
      if (
        !name ||
        cls.students.some(
          (s) => s !== student && s.name.toLowerCase() === name.toLowerCase(),
        )
      )
        return fail("Use a unique student name.");
      change({
        students: cls.students.map((s) => (s === student ? { ...s, name } : s)),
      });
      close();
    } else {
      wait(true);
      try {
        const stored =
          modal === "restore"
            ? await fields.file.text()
            : localStorage.getItem(vault);
        const result = await unlock(fields.password, stored);
        if (modal === "restore") localStorage.setItem(vault, stored);
        auth.current = result.auth;
        setData(result.data);
        nav(0);
      } catch {
        fail("Check the teacher password and backup file.");
      } finally {
        wait(false);
      }
    }
  }
  const feedback = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  const backup = (
    <button
      className="secondary"
      onClick={async () => {
        await writes.current;
        downloadBackup();
      }}
    >
      <Download />
      Save encrypted backup
    </button>
  );
  const restore = (
    <button
      className="link"
      onClick={() => {
        fail("");
        open("restore");
      }}
    >
      <Upload size={17} />
      Restore backup
    </button>
  );
  const restoreForm = modal === "restore" && (
    <Modal title="Restore teacher workspace" close={close}>
      <form onSubmit={submit}>
        <label>
          BookTick backup
          <input type="file" name="file" accept=".json" required />
        </label>
        <label>
          Backup password
          <input name="password" type="password" required />
        </label>
        {!data?.demo && (
          <label className="confirm">
            <input type="checkbox" required />
            Replace the workspace on this browser with this backup.
          </label>
        )}
        {feedback}
        <button className="primary" disabled={busy}>
          Restore workspace
        </button>
      </form>
    </Modal>
  );
  if (!data)
    return (
      <main className="lock-screen">
        <section className="panel">
          <Brand />
          <img src="./pip.webp" className="little" alt="" />
          <h2>Teacher sign-in</h2>
          <form onSubmit={submit}>
            <label>
              Workspace password
              <input
                type="password"
                autoComplete="current-password"
                name="password"
                required
              />
            </label>
            {!modal && feedback}
            <button disabled={busy} className="primary">
              <LockKeyhole />
              Unlock workspace
            </button>
          </form>
          {restore}
        </section>
        {restoreForm}
      </main>
    );
  const addButton = (
    <button className="primary" onClick={() => open("new")}>
      <Plus />
      New homework
    </button>
  );
  const labels = (
    <button className="secondary" onClick={() => open("labels")}>
      <QrCode />
      Print QR labels
    </button>
  );
  const classroom = (
    <button className="primary" onClick={() => open("class")}>
      <Plus />
      {data.demo ? "Set up my class" : "New class"}
    </button>
  );
  const taskList = cls.assignments.map((task) => (
    <button key={task.id} className="list-item" onClick={() => choose(task)}>
      <span className="tile">
        <BookOpen />
      </span>
      <span className="grow">
        <b>{task.title}</b>
        <small>
          {task.subject} · {dueLabel(task.due)}
        </small>
      </span>
      <span className="count">
        {Object.keys(task.records).length} / {cls.students.length}
      </span>
      {a === task ? <Check className="blue" /> : <ChevronRight />}
    </button>
  ));
  const names = (
    <label>
      Student names
      <textarea
        placeholder={"One name per line"}
        name="names"
        required
        rows="5"
      />
    </label>
  );
  const tabsUI = (
    <nav>
      {tabs.map(([name, Icon], i) => (
        <button
          key={name}
          aria-current={tab === i ? "page" : undefined}
          onClick={() => nav(i)}
        >
          <Icon size={20} strokeWidth={2.35} />
          {name}
        </button>
      ))}
    </nav>
  );
  return (
    <>
      <header className="top">
        <div className="wrap top-in">
          <button onClick={() => nav(0)}>
            <Brand />
          </button>
          {tabsUI}
          <div className="user">
            <button className="class-picker" onClick={() => open("classes")}>
              <GraduationCap size={22} />
              <span>{cls.name}</span>
              {data.demo && <small>Demo</small>}
              <ChevronDown size={17} />
            </button>
            <button
              className="profile"
              aria-label="Teacher workspace"
              onClick={() => open("account")}
            >
              <img src="./teacher.svg" alt="" />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap desk">
        {warning && (
          <p role="alert" className="error">
            {warning}
          </p>
        )}
        {!tab && (
          <>
            <Banner a={a} open={open} hasStudents={cls.students.length} />
            {a ? (
              <Checklist key={a.id} a={a} cls={cls} review={review} />
            ) : (
              <div className="panel empty">
                <BookOpen />
                Create your first homework to start collecting books.
              </div>
            )}
          </>
        )}
        {tab > 0 && (
          <div className="heading">
            <h1>{tabs[tab][0]}</h1>
            <div className="actions">
              {tab === 1 ? (
                addButton
              ) : tab === 2 ? (
                <>
                  {labels}
                  {data.demo ? (
                    classroom
                  ) : (
                    <button className="primary" onClick={() => open("add")}>
                      <Plus />
                      Add students
                    </button>
                  )}
                </>
              ) : (
                <span className="inline">
                  <GraduationCap />
                  {cls.name}
                </span>
              )}
            </div>
          </div>
        )}
        {tab === 1 && (
          <section className="panel list">
            {taskList.length ? (
              taskList
            ) : (
              <p className="empty">No homework yet.</p>
            )}
          </section>
        )}
        {tab === 2 && (
          <section className="panel list">
            {cls.students.map((s) => (
              <button
                key={s.id}
                className="list-item"
                onClick={() => {
                  select(s.id);
                  open("history");
                }}
              >
                <Pal student={s} />
                <b className="grow">{s.name}</b>
                <ChevronRight />
              </button>
            ))}
          </section>
        )}
        {tab === 3 && (
          <Progress
            cls={cls}
            inspect={(s) => {
              select(s);
              open("history");
            }}
          />
        )}
        <footer>
          {data.demo ? (
            <>
              <span>Sample class · Changes last for this tab</span>
              <button className="link" onClick={() => open("class")}>
                Set up my class <ChevronRight size={16} />
              </button>
            </>
          ) : (
            <button className="link" onClick={() => open("account")}>
              <ShieldCheck size={17} />
              Saved on this browser · Manage backups
            </button>
          )}
        </footer>
      </main>
      {modal === "scan" && (
        <Scanner
          assignment={a}
          students={cls.students}
          resumeCamera={liveScan.current}
          onSelect={(sid, live) => {
            liveScan.current = live;
            review(sid);
          }}
          onClose={close}
        />
      )}
      {modal === "labels" && (
        <Labels className={cls.name} students={cls.students} onClose={close} />
      )}
      {modal === "review" && (
        <Review
          key={student.id}
          assignment={a}
          student={student}
          record={a.records[student.id]}
          onSave={save}
          avatar={url(student)}
          onClose={close}
          onNext={() => open("scan")}
        />
      )}
      {modal === "choose" && (
        <Modal title="Choose homework" close={close}>
          {taskList}
          {addButton}
        </Modal>
      )}
      {modal === "classes" && (
        <Modal title="My classes" close={close}>
          {data.classes.map((c) => (
            <button
              key={c.id}
              className="list-item"
              onClick={() => {
                update({ ...data, active: c.id });
                nav(0);
              }}
            >
              <GraduationCap />
              <b className="grow">
                {c.name}
                {data.demo ? " · Sample" : ""}
              </b>
              <span>{c.students.length} students</span>
              {c === cls && <Check className="blue" />}
            </button>
          ))}
          {classroom}
          {data.demo && restore}
        </Modal>
      )}
      {modal === "account" && (
        <Modal title="Teacher workspace" close={close}>
          <div className="stack">
            {data.demo ? (
              <>
                <p>
                  Explore a sample class in this tab. Create a
                  password-protected workspace before adding real students.
                </p>
                {classroom}
                {restore}
              </>
            ) : (
              <>
                <p>
                  Your classes are stored in this browser. Save a backup before
                  clearing browser data or switching devices.
                </p>
                {backup}
                <button
                  className="primary"
                  onClick={async () => {
                    await writes.current;
                    auth.current = null;
                    setData(null);
                    nav(0);
                  }}
                >
                  <LockKeyhole />
                  Lock workspace
                </button>
              </>
            )}
            {labels}
          </div>
        </Modal>
      )}
      {restoreForm}
      {modal === "history" && (
        <Modal title={student.name} close={close}>
          {cls.assignments.map((task) => (
            <button
              key={task.id}
              className="list-item history"
              onClick={() => {
                choose(task);
                review(student.id);
              }}
            >
              <span className="grow">
                <b>{task.title}</b>
                <small>
                  {dueLabel(task.due)}
                  {task.records[student.id]?.late ? " · Late" : ""}
                </small>
              </span>
              <Status r={task.records[student.id]} />
              <Seals r={task.records[student.id]} />
              <ChevronRight size={16} />
            </button>
          ))}
          {!cls.assignments.length && <p>No homework yet.</p>}
          {!data.demo && (
            <button className="link" onClick={() => open("rename")}>
              <Pencil size={16} />
              Edit name
            </button>
          )}
        </Modal>
      )}
      {["new", "class", "add", "rename"].includes(modal) && (
        <Modal
          key={modal}
          title={
            {
              new: "New homework",
              class: "Set up a class",
              add: "Add students",
              rename: "Edit student name",
            }[modal]
          }
          close={close}
        >
          <form onSubmit={submit}>
            {modal === "new" && (
              <>
                <label>
                  Homework title
                  <input
                    name="title"
                    maxLength="65"
                    required
                    placeholder="e.g. Fractions, pages 12–14"
                  />
                </label>
                <label>
                  Subject
                  <input
                    name="subject"
                    required
                    maxLength="32"
                    defaultValue={a?.subject || ""}
                    placeholder="e.g. Mathematics"
                  />
                </label>
                <label>
                  Due date
                  <input type="date" name="due" defaultValue={day()} required />
                </label>
                <p>
                  Late after the due date. A submission earns one chop, and all
                  correct earns one more.
                </p>
                {data.demo && (
                  <p>Sample class · This homework lasts for this tab.</p>
                )}
              </>
            )}
            {modal === "class" && (
              <>
                <label>
                  Class name
                  <input
                    required
                    name="name"
                    maxLength="32"
                    placeholder="e.g. Class 3A"
                  />
                </label>
                {names}
                {data.demo && (
                  <>
                    <label>
                      Teacher password
                      <input
                        name="password"
                        type="password"
                        minLength="8"
                        autoComplete="new-password"
                        placeholder="At least 8 characters"
                        required
                      />
                    </label>
                    <label>
                      Confirm password
                      <input
                        name="confirm"
                        type="password"
                        autoComplete="new-password"
                        required
                      />
                    </label>
                    <p>
                      Saved in this browser only. Keep your password safe.
                      There’s no password reset. Download backups from your
                      profile.
                    </p>
                  </>
                )}
              </>
            )}
            {modal === "add" && names}
            {modal === "rename" && (
              <label>
                Student name
                <input
                  name="name"
                  defaultValue={student.name}
                  maxLength="65"
                  required
                />
              </label>
            )}
            {feedback}
            <button className="primary" disabled={busy}>
              <Check />
              {
                {
                  new: "Create homework",
                  class: "Create class",
                  add: "Add students",
                  rename: "Save name",
                }[modal]
              }
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
