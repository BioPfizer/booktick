import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  FileInput,
  BookOpen,
  ChartNoAxesColumn,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  GraduationCap,
  House,
  LockKeyhole,
  Trash2,
  Pencil,
  Plus,
  ChevronLeft,
  ScanLine,
  QrCode,
  ShieldCheck,
  Upload,
  UsersRound,
  X,
} from "lucide-react";
import "@fontsource-variable/nunito";
import "./styles.css";
import "./nic.css";
import { readVault, storeVault, persist, downloadBackup } from "./storage";
import { ImportList } from "./ImportList";
import { Note } from "./Note";
import {
  Home,
  Age,
  Fields,
  HomeworkList,
  NoteMark,
  followups,
  context,
} from "./Work";
import { Review } from "./Review";
import { Scanner, Labels } from "./Scanner";
import { Checklist, Progress, Pal, Status, Seals, url } from "./Dashboard";
import {
  id,
  day,
  newClass,
  addCodes,
  privateRoster,
  codesOnly,
  labelClass,
  revoke,
  sample,
  credentials,
  unlock,
  demoKey,
  dueLabel,
} from "./data";

const tabs = [
  ["Home", House],
  ["Homework", BookOpen],
  ["Students", UsersRound],
  ["Progress", ChartNoAxesColumn],
];
function Brand() {
  return (
    <span className="brand">
      <img src="./mark.svg" alt="" />
      Nic<span>Edu</span>
    </span>
  );
}
function Modal({ title, close, children, saving = false }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (!saving) close();
      }}
      aria-label={title}
      onClick={(e) => {
        if (!saving && e.target === ref.current) close();
      }}
    >
      <div className="inside">
        <div className="modal-title">
          <h2>{title}</h2>
          <button
            className="x"
            disabled={saving}
            aria-label="Close"
            onClick={close}
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
async function initial() {
  if (await readVault()) return null;
  if (sessionStorage.getItem(demoKey)) {
    const data = JSON.parse(sessionStorage.getItem(demoKey));
    return { ...data, classes: data.classes.map(codesOnly) };
  }
  const data = sample();
  sessionStorage.setItem(demoKey, JSON.stringify(data));
  return data;
}
function App() {
  const [data, setData] = useState(undefined);
  const [importing, setImporting] = useState(false);
  const [roster, setRoster] = useState(null);
  const [labelIds, setLabelIds] = useState(undefined);
  const [saving, setSaving] = useState(false);
  const failedWrite = useRef(false);
  const [today, setToday] = useState(() => day());
  const [mode, setMode] = useState("Overdue");
  const [detail, setDetail] = useState(false);
  useEffect(() => {
    initial()
      .then(setData)
      .catch(() => warn("Can’t open saved classes. Check browser storage."));
    const refresh = () => setToday(day());
    const timer = setInterval(refresh, 15000);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const [tab, setTab] = useState(0),
    [modal, open] = useState(""),
    [studentId, select] = useState("");
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [warning, warn] = useState("");
  const auth = useRef(null),
    writes = useRef(Promise.resolve()),
    liveScan = useRef(false);
  const raw = data?.classes.find((c) => c.id === data.active);
  const cls = raw && labelClass(raw, data.demo);
  const a = cls?.assignments.find((a) => a.id === cls.current);
  const eligible = cls?.students.filter(
    (s) => !a?.through || s.number <= a.through,
  );
  const student = cls?.students.find((s) => s.id === studentId);
  const close = () => {
    setImporting(false);
    setRoster(null);
    setLabelIds(undefined);
    open("");
    fail("");
    liveScan.current = false;
  };
  function nav(t, showDetail = false) {
    setDetail(showDetail);
    close();
    setTab(t);
    if (!t) setMode("Overdue");
    window.scrollTo(0, 0);
  }
  function update(next) {
    setData(next);
    const key = auth.current;
    setSaving(true);
    const commit = writes.current
      .then(() => persist(next, key))
      .then(() => {
        failedWrite.current = false;
        warn("");
      })
      .catch(() => {
        failedWrite.current = true;
        warn("Not saved. Keep this tab open. Free storage and retry.");
      });
    writes.current = commit;
    commit.then(() => {
      if (writes.current === commit) setSaving(false);
    });
  }
  function change(changes) {
    update({
      ...data,
      classes: data.classes.map((c) =>
        c === raw ? codesOnly({ ...raw, ...changes }) : c,
      ),
    });
  }
  function choose(task) {
    change({ current: task.id });
    nav(1, true);
  }
  function review(s) {
    select(s);
    open("review");
  }
  function showTask(sid, task, action) {
    select(sid);
    if (task.id !== a?.id && action !== "pending") change({ current: task.id });
    open(action);
  }
  function saveNote(note, permission) {
    const notes = { ...a.notes };
    if (note) notes[studentId] = note;
    else delete notes[studentId];
    if (note?.photo && !student.photoPermission && !permission) return;
    change({
      students: raw.students.map((s) =>
        s.id === student.id && permission
          ? { ...s, photoPermission: { confirmedAt: new Date().toISOString() } }
          : s,
      ),
      assignments: cls.assignments.map((task) =>
        task === a ? { ...a, notes } : task,
      ),
    });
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

  // Only show stickers for IDs that were successfully committed.
  async function saveClass(next, added, password) {
    wait(true);
    try {
      await writes.current;
      const login = data.demo ? await credentials(password) : auth.current;
      if (data.demo && (await readVault())) throw Error();
      await persist(next, login);
      if (data.demo) navigator.storage?.persist?.().catch(() => {});
      auth.current = login;
      failedWrite.current = false;
      warn("");
      setData(next);
      if (roster) {
        nav(2);
        setLabelIds(added.map((s) => s.id));
        open("labels");
      } else if (modal === "class") nav(0);
      else close();
    } catch {
      fail("Couldn’t save this class. Check browser storage and try again.");
    } finally {
      wait(false);
    }
  }
  const importedNames = (students) =>
    roster ? Object.fromEntries(students.map((s, i) => [s.id, roster[i]])) : {};
  async function submit(e) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    fail("");
    const count = roster?.length ?? Number(fields.count);
    if (
      ["class", "add"].includes(modal) &&
      (!Number.isInteger(count) || count < 1 || count > 200 || !fields.approved)
    )
      return fail("Check the class size and permissions.");
    if (modal === "class") {
      const c = newClass(fields.name.trim(), count);
      c.authorisedAt = new Date().toISOString();
      if (!c.name) return fail("Enter a class name.");
      if (
        !data.demo &&
        data.classes.some(
          (prev) => prev.name.toLowerCase() === c.name.toLowerCase(),
        )
      )
        return fail("Choose a different class name.");
      if (data.demo && fields.password !== fields.confirm)
        return fail("Passwords don’t match.");
      c.displayNames = importedNames(c.students);
      await saveClass(
        { classes: data.demo ? [c] : [...data.classes, c], active: c.id },
        c.students,
        fields.password,
      );
    } else if (modal === "add") {
      const start = raw.lastNumber || raw.students.length;
      const added = addCodes(start, count);
      const updated = {
        ...raw,
        students: [...raw.students, ...added],
        displayNames: { ...raw.displayNames, ...importedNames(added) },
        lastNumber: start + count,
        authorisedAt: new Date().toISOString(),
        assignments: raw.assignments.map((task) =>
          task.due < day() ? { ...task, through: task.through ?? start } : task,
        ),
      };
      await saveClass(
        {
          ...data,
          classes: data.classes.map((c) => (c === raw ? updated : c)),
        },
        added,
      );
    } else if (modal === "new") {
      const task = {
        id: id(),
        title: fields.title.trim() || fields.category.trim(),
        category: fields.category.trim(),
        subject: fields.subject.trim(),
        due: fields.due,
        records: {},
      };
      if (!task.category || !task.subject)
        return fail("Choose a subject and category.");
      change({ current: task.id, assignments: [task, ...cls.assignments] });
      nav(1, true);
    } else {
      wait(true);
      try {
        const stored =
          modal === "restore" ? await fields.file.text() : await readVault();
        const result = await unlock(fields.password, stored);
        if (modal === "restore") {
          await writes.current;
          await storeVault(stored);
        }
        auth.current = result.auth;
        setData({
          ...result.data,
          classes: result.data.classes.map(privateRoster),
        });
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
        if (failedWrite.current) return fail("Retry saving before backing up.");
        try {
          await downloadBackup();
        } catch {
          warn("Backup failed. Check device storage.");
        }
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
          NicEdu backup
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
  if (data === undefined)
    return (
      <main className="lock-screen">
        <section className="panel">
          <Brand />
          {warning && (
            <>
              <p role="alert">{warning}</p>
              <button className="secondary" onClick={() => location.reload()}>
                Retry
              </button>
            </>
          )}
        </section>
      </main>
    );
  if (!data)
    return (
      <main className="lock-screen">
        <section className="panel">
          <Brand />
          <img src="./pip.webp" className="little" alt="" />
          <h2>Teacher or tutor</h2>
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
  const classSize = (
    <>
      <button
        className="ri-trigger"
        disabled={busy}
        type="button"
        onClick={() => setImporting(true)}
      >
        <FileInput size={23} />
        <span>
          {roster ? roster.length + " names reviewed" : "Import list"}
          <small>{roster ? "Tap to edit" : "Camera, PDF or Excel"}</small>
        </span>
        <ChevronRight size={19} />
      </button>
      {roster ? (
        <button
          type="button"
          disabled={busy}
          className="link ri-manual"
          onClick={() => setRoster(null)}
        >
          Use numbers instead
        </button>
      ) : (
        <label>
          {modal === "add" ? "How many more?" : "Number of pupils"}
          <input
            name="count"
            inputMode="numeric"
            type="number"
            min="1"
            max="200"
            placeholder="e.g. 24"
            required
          />
        </label>
      )}
      <div className="permission">
        Names optional. QR labels show codes only.{" "}
        <a href="./permission.html" target="_blank" rel="noopener">
          Permission form
        </a>
      </div>
      <label className="confirm">
        <input type="checkbox" name="approved" required />I have approval and
        any required guardian permissions for these records.
      </label>
    </>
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
            {warning}{" "}
            {failedWrite.current && (
              <button className="link" onClick={() => update(data)}>
                Retry
              </button>
            )}
          </p>
        )}
        {!tab && (
          <Home
            key={cls.id}
            cls={cls}
            today={today}
            mode={mode}
            setMode={setMode}
            open={open}
            showTask={showTask}
          />
        )}
        {tab > 0 && !(tab === 1 && detail && a) && (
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
        {tab === 1 &&
          (detail && a ? (
            <>
              <button className="link back" onClick={() => nav(1)}>
                <ChevronLeft size={19} />
                Homework
              </button>
              <div className="heading task-heading">
                <div>
                  <small>
                    {context(a)} · {dueLabel(a.due)}
                  </small>
                  <h1>{a.title}</h1>
                </div>
                <button className="primary" onClick={() => open("scan")}>
                  <ScanLine />
                  Scan homework
                </button>
              </div>
              <Checklist
                key={a.id}
                a={a}
                cls={{ ...cls, students: eligible }}
                review={review}
              />
            </>
          ) : (
            <HomeworkList cls={cls} choose={choose} />
          ))}
        {tab === 2 && (
          <section className="panel list">
            <button
              className="ri-trigger ri-direct"
              onClick={() => setImporting(true)}
            >
              <FileInput size={22} />
              <span>
                Import list
                <small>
                  {data.demo
                    ? "Set up a class"
                    : "Add new pupils to " + cls.name}{" "}
                  · Camera, PDF or Excel
                </small>
              </span>
              <ChevronRight size={19} />
            </button>
            {!data.demo && cls.students.length > 0 && (
              <div className="name-tool">
                <button className="link" onClick={() => open("names")}>
                  <Pencil size={17} />
                  Edit names
                </button>
              </div>
            )}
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
                <b className="grow">
                  {s.name}
                  {s.alias && <small>{s.code}</small>}
                </b>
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
              <span>Demo · Notes clear on reload</span>
              <button className="link" onClick={() => open("class")}>
                Set up my class <ChevronRight size={16} />
              </button>
            </>
          ) : (
            <button className="link" onClick={() => open("account")}>
              <ShieldCheck size={17} />
              {saving
                ? "Saving…"
                : failedWrite.current
                  ? "Not saved"
                  : "On this device · Backups"}
            </button>
          )}
        </footer>
      </main>
      {importing && (
        <ImportList
          existing={
            modal === "class" || modal === "names" || data.demo
              ? []
              : cls.students.map((s) => s.name)
          }
          start={
            modal === "class" || data.demo
              ? 0
              : raw.lastNumber || raw.students.length
          }
          initial={roster || []}
          matchCodes={
            modal === "names" ? cls.students.map((s) => s.code) : undefined
          }
          onClose={() => setImporting(false)}
          onUse={(names) => {
            setRoster(names);
            setImporting(false);
            fail("");
            if (!modal) open(data.demo ? "class" : "add");
          }}
        />
      )}
      {modal === "scan" && (
        <Scanner
          assignment={a}
          students={eligible}
          resumeCamera={liveScan.current}
          onSelect={(sid, live) => {
            liveScan.current = live;
            review(sid);
          }}
          onClose={close}
        />
      )}
      {modal === "labels" && (
        <Labels
          initialIds={labelIds}
          className={cls.name}
          students={cls.students}
          onClose={close}
        />
      )}
      {modal === "review" && (
        <Review
          key={student.id}
          assignment={a}
          student={student}
          note={a.notes?.[student.id]}
          onNote={saveNote}
          record={a.records[student.id]}
          onSave={save}
          avatar={url(student)}
          onClose={close}
          onNext={() => open("scan")}
        />
      )}
      {modal === "pickscan" && (
        <Modal title="Scan which homework?" close={close}>
          <HomeworkList
            cls={cls}
            choose={(task) => {
              change({ current: task.id });
              open("scan");
            }}
          />
        </Modal>
      )}
      {modal === "pending" && (
        <Modal title={student.name} close={close}>
          {followups(cls, today, mode)
            .find((g) => g.s.id === student.id)
            ?.tasks.map(({ task, days, note }) => (
              <button
                className="list-item"
                key={task.id}
                onClick={() =>
                  showTask(
                    student.id,
                    task,
                    mode === "Notes" ? "note" : "review",
                  )
                }
              >
                <span className="grow">
                  <b>{task.title}</b>
                  <small>{context(task)}</small>
                </span>
                {note && <NoteMark note={note} />}
                {mode !== "Notes" && <Age days={days} />}
                <ChevronRight size={17} />
              </button>
            ))}
        </Modal>
      )}
      {modal === "note" && (
        <Note
          note={a.notes?.[student.id]}
          student={student}
          assignment={a}
          onClose={close}
          onSave={saveNote}
        />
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
              {c === raw && <Check className="blue" />}
            </button>
          ))}
          {classroom}
          {data.demo && restore}
        </Modal>
      )}
      {modal === "account" && (
        <Modal title="Teacher workspace" close={close}>
          <div className="stack">
            {feedback}
            {data.demo ? (
              <>
                <p>Demo notes clear on reload. Set up a class to save them.</p>
                {classroom}
                {restore}
              </>
            ) : (
              <>
                <p>Saved here only. Back up before changing devices.</p>
                {backup}
                <button
                  className="primary"
                  onClick={async () => {
                    await writes.current;
                    if (failedWrite.current) {
                      close();
                      return;
                    }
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
            <a
              className="link"
              href="./permission.html"
              target="_blank"
              rel="noopener"
            >
              Guardian form · BM / EN
            </a>
          </div>
        </Modal>
      )}
      {restoreForm}
      {modal === "names" && !data.demo && (
        <Modal title="Display names" close={close} saving={busy}>
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const displayNames = {};
              const seen = new Set();
              for (const s of cls.students) {
                const alias = String(fields.get(s.id) || "").trim();
                const label = (alias || s.code).toLocaleLowerCase();
                if (seen.has(label))
                  return fail("Use an initial to tell pupils apart.");
                seen.add(label);
                if (alias) displayNames[s.id] = alias;
              }
              if (roster) {
                const updated = { ...raw, displayNames };
                saveClass(
                  {
                    ...data,
                    classes: data.classes.map((c) => (c === raw ? updated : c)),
                  },
                  raw.students,
                );
              } else {
                change({ displayNames });
                close();
              }
            }}
          >
            <p>
              Use a first name or nickname. Leave blank for the code. Names stay
              in this workspace and its encrypted backups.
            </p>
            {!cls.students.some((s) => s.alias) && (
              <button
                type="button"
                disabled={busy}
                className="link"
                onClick={() => setImporting(true)}
              >
                <FileInput size={18} />
                Import in code order
              </button>
            )}
            <div className="alias-fields" key={JSON.stringify(roster)}>
              {cls.students.map((s, i) => (
                <label key={s.id}>
                  {s.code}
                  <input
                    name={s.id}
                    defaultValue={roster?.[i] || s.alias || ""}
                    placeholder="Nickname"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={65}
                  />
                </label>
              ))}
            </div>
            {feedback}
            <button className="primary" disabled={busy}>
              <Check />
              {roster ? "Save & make stickers" : "Save names"}
            </button>
          </form>
        </Modal>
      )}
      {modal === "history" && (
        <Modal title={student.name} close={close}>
          {cls.assignments
            .filter((task) => !task.through || student.number <= task.through)
            .map((task) => (
              <button
                key={task.id}
                className="list-item history"
                onClick={() => {
                  showTask(student.id, task, "review");
                }}
              >
                <span className="grow">
                  <b>{task.title}</b>
                  <small>
                    {context(task)} · {dueLabel(task.due)}
                    {task.records[student.id]?.late ? " · Late" : ""}
                  </small>
                </span>
                {task.notes?.[student.id] && (
                  <NoteMark note={task.notes[student.id]} />
                )}
                <Status r={task.records[student.id]} />
                <Seals r={task.records[student.id]} />
                <ChevronRight size={16} />
              </button>
            ))}
          {!cls.assignments.length && <p>No homework yet.</p>}
          {!data.demo && (
            <button className="link" onClick={() => open("privacy")}>
              <ShieldCheck size={18} />
              Permissions
            </button>
          )}
        </Modal>
      )}
      {modal === "privacy" && (
        <Modal title={student.name} close={close}>
          <div className="stack">
            <p>
              {student.photoPermission
                ? "Work photos approved · " +
                  new Date(
                    student.photoPermission.confirmedAt,
                  ).toLocaleDateString("en-GB")
                : "Work photos off"}
            </p>
            {student.photoPermission && (
              <button
                className="secondary warn"
                onClick={() => open("withdraw")}
              >
                Withdraw photo permission
              </button>
            )}
            <a
              className="link"
              href="./permission.html"
              target="_blank"
              rel="noopener"
            >
              Guardian form · BM / EN
            </a>
            <button className="secondary warn" onClick={() => open("remove")}>
              <Trash2 size={17} />
              Remove pupil records
            </button>
          </div>
        </Modal>
      )}
      {["remove", "withdraw"].includes(modal) && (
        <Modal
          title={
            modal === "remove"
              ? "Remove " + student.name + "?"
              : "Delete work photos?"
          }
          close={close}
        >
          <p>
            {modal === "remove"
              ? "Delete this code, progress, notes and photos."
              : "Remove all photos for this code and turn off photos."}{" "}
            Old backups are separate. This can’t be undone.
          </p>
          <button
            className="primary"
            onClick={() => {
              change(revoke(raw, student.id, modal === "remove"));
              close();
            }}
          >
            Confirm deletion
          </button>
        </Modal>
      )}
      {["new", "class", "add"].includes(modal) && (
        <Modal
          key={modal}
          saving={busy}
          title={
            {
              new: "New homework",
              class: "Set up a class",
              add: "Add students",
            }[modal]
          }
          close={close}
        >
          <form onSubmit={submit}>
            {modal === "new" && <Fields cls={cls} active={a} />}
            {modal === "class" && (
              <>
                <label>
                  Class label
                  <input
                    required
                    name="name"
                    maxLength="32"
                    placeholder="e.g. Class 3A"
                  />
                </label>
                {classSize}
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
                      Saved here only. No password reset. Back up from your
                      profile.
                    </p>
                  </>
                )}
              </>
            )}
            {modal === "add" && classSize}
            {feedback}
            <button className="primary" disabled={busy}>
              <Check />
              {
                {
                  new: "Create homework",
                  class: roster ? "Save & make stickers" : "Create class",
                  add: roster ? "Save & make stickers" : "Add students",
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
