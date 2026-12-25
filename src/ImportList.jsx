import { useEffect, useRef, useState } from "react";
import {
  Camera,
  Image as Picture,
  FileText,
  Sheet,
  ShieldCheck,
  ChevronRight,
  X,
  RotateCw,
  Plus,
  Check,
  FileInput,
  ScanLine,
  ArrowLeft,
  LoaderCircle,
  Undo2,
} from "lucide-react";
import { analyseRows, extractNames, readWorkbook } from "./roster";
import { maxFile, photograph, turn, crop, readPages } from "./readList";
import "./import.css";

function PhotoEditor({ photo, rotate, scan }) {
  const frame = useRef();
  const [box, resize] = useState({ l: 0, t: 0, r: 1, b: 1 });
  useEffect(() => {
    frame.current.replaceChildren(photo);
  }, [photo]);
  function drag(e) {
    const { left, top, width, height } = frame.current.getBoundingClientRect();
    const x = (e.clientX - left) / width,
      y = (e.clientY - top) / height;
    const [h, v] = e.currentTarget.dataset.corner;
    resize((old) => ({
      ...old,
      [h]:
        h === "l"
          ? Math.max(0, Math.min(x, old.r - 0.12))
          : Math.min(1, Math.max(x, old.l + 0.12)),
      [v]:
        v === "t"
          ? Math.max(0, Math.min(y, old.b - 0.1))
          : Math.min(1, Math.max(y, old.t + 0.1)),
    }));
  }
  return (
    <>
      <div className="ri-hint">
        <span>Drag the corners around the names.</span>
        <button
          aria-label="Rotate photo"
          className="x"
          onClick={() => {
            resize({ l: 0, t: 0, r: 1, b: 1 });
            rotate(turn(photo));
          }}
        >
          <RotateCw size={20} />
        </button>
      </div>
      <div className="ri-photo-area">
        <div className="ri-photo">
          <div ref={frame} />
          <div className="ri-shade">
            <div
              style={{
                left: box.l * 100 + "%",
                top: box.t * 100 + "%",
                right: (1 - box.r) * 100 + "%",
                bottom: (1 - box.b) * 100 + "%",
              }}
            />
          </div>
          {["lt", "rt", "lb", "rb"].map((c) => (
            <button
              key={c}
              data-corner={c}
              aria-label={
                "Crop " +
                (c[1] === "t" ? "top" : "bottom") +
                " " +
                (c[0] === "l" ? "left" : "right")
              }
              style={{
                left: box[c[0]] * 100 + "%",
                top: box[c[1]] * 100 + "%",
              }}
              onPointerDown={(e) =>
                e.currentTarget.setPointerCapture(e.pointerId)
              }
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e);
              }}
              onKeyDown={(e) => {
                const delta = {
                  ArrowUp: [0, -0.025],
                  ArrowDown: [0, 0.025],
                  ArrowLeft: [-0.025, 0],
                  ArrowRight: [0.025, 0],
                }[e.key];
                if (!delta) return;
                e.preventDefault();
                const rect = frame.current.getBoundingClientRect();
                drag({
                  currentTarget: e.currentTarget,
                  clientX: rect.left + (box[c[0]] + delta[0]) * rect.width,
                  clientY: rect.top + (box[c[1]] + delta[1]) * rect.height,
                });
              }}
            />
          ))}
        </div>
      </div>
      <button className="primary" onClick={() => scan(crop(photo, box))}>
        <ScanLine />
        Read names
      </button>
    </>
  );
}
const normal = (s) =>
  s.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
function issues(names, existing) {
  const used = new Set(existing.map(normal)),
    counts = new Map();
  for (const n of names)
    counts.set(normal(n), (counts.get(normal(n)) || 0) + 1);
  return names.map((s) => {
    const n = normal(s);
    if (!n) return "Type a name or remove this row.";
    if (n.length > 65) return "Shorten to 65 characters.";
    if (!/\p{L}/u.test(n) || /[\p{N}:;<>]|@\S+\./u.test(n))
      return "Use a name only.";
    if (used.has(n)) return "Already in class. Check this name.";
    if (counts.get(n) > 1) return "Same name. Add an initial.";
    return "";
  });
}
const sources = [
  ["camera", "Scan list", "Use the camera", Camera, "image/*"],
  ["photo", "Choose photo", "From your library", Picture, "image/*"],
  [
    "pdf",
    "Import PDF",
    "Text or scanned pages",
    FileText,
    "application/pdf,.pdf",
  ],
  [
    "excel",
    "Import Excel",
    "XLSX or XLS",
    Sheet,
    ".xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ],
];
const rowsFor = (names) =>
  names.map((value) => ({ id: crypto.randomUUID(), value }));

export function ImportList({
  existing = [],
  initial = [],
  start = 0,
  matchCodes,
  onUse,
  onClose,
}) {
  const dialog = useRef(),
    job = useRef(),
    list = useRef();
  const [phase, setPhase] = useState(initial.length ? "review" : "pick");
  const [status, report] = useState(""),
    [error, fail] = useState("");
  const [photo, setPhoto] = useState(null),
    [sheets, setSheets] = useState([]);
  const [sheet, pickSheet] = useState(0),
    [column, pickColumn] = useState(0);
  const [before, setBefore] = useState([]),
    [batch, setBatch] = useState(() => rowsFor(initial));
  const [undo, setUndo] = useState(null);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => {
      job.current?.abort();
      el.close();
    };
  }, []);
  function stage(next) {
    fail("");
    setPhase(next);
    setUndo(null);
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  const all = [...before, ...batch],
    values = all.map((row) => row.value.trim().replace(/\s+/g, " "));
  const errors = issues(values, existing);
  const firstError = errors.findIndex(Boolean);
  const wrongCount = matchCodes && matchCodes.length !== all.length;
  const code = (i) =>
    matchCodes?.[i] || "Pupil " + String(i + start + 1).padStart(2, "0");
  function selectSheet(data, index, chosen) {
    const rows = data[index].rows;
    const spec = analyseRows(rows);
    const col = chosen ?? spec.column;
    pickSheet(index);
    pickColumn(col);
    const names = extractNames(rows, col, spec.start);
    setBatch(rowsFor(names));
    stage("review");
    if (!names.length)
      fail("No names found. Check the column or try a clearer list.");
    else if (data[index].empty)
      fail("Some pages were blank. Check the list before saving.");
  }
  function cancel() {
    job.current?.abort();
    setPhoto(null);
    setSheets([]);
    if (before.length) {
      setBatch(before);
      setBefore([]);
      stage("review");
    } else stage("pick");
  }
  async function process(kind, file) {
    const controller = new AbortController();
    job.current = controller;
    const { signal } = controller;
    stage("loading");
    report("Reading on this device…");
    try {
      if (file.size > maxFile) throw Error("Choose a file under 25 MB.");
      if (kind === "camera" || kind === "photo") {
        const image = await photograph(file);
        signal.throwIfAborted();
        setPhoto(image);
        stage("photo");
        return;
      }
      const data =
        kind === "excel"
          ? await readWorkbook(file)
          : await readPages(file, signal, report);
      signal.throwIfAborted();
      if (!data?.length) throw Error("No readable pages found.");
      setPhoto(null);
      setSheets(data);
      selectSheet(data, 0);
    } catch (e) {
      if (signal.aborted) return;
      stage(photo ? "photo" : "pick");
      const message =
        e.name === "PasswordException"
          ? "Unlock the PDF first."
          : kind === "excel"
            ? e.message
            : /^Choose |^Close other|^No readable/.test(e.message)
              ? e.message
              : kind === "pdf"
                ? "Couldn’t read this PDF. Try a clear photo of the names."
                : kind === "scan"
                  ? "Scan failed. Check your connection and try again."
                  : "Use a clear JPEG or PNG photo.";
      fail(message);
    }
  }
  const spec = sheets.length ? analyseRows(sheets[sheet].rows) : null;
  function update(rows) {
    setBefore([]);
    setBatch(rows);
    setSheets([]);
    setUndo(null);
    fail("");
  }
  const heading = {
    pick: "Import list",
    loading: "Reading list",
    photo: "Check photo",
    review: "Review names",
  }[phase];
  return (
    <dialog className="ri" aria-label={heading} ref={dialog} onCancel={onClose}>
      <div className="ri-content">
        <div className="modal-title">
          {phase !== "pick" && (
            <button className="x" onClick={cancel} aria-label="Back">
              <ArrowLeft size={20} />
            </button>
          )}
          <h2>{heading}</h2>
          <button className="x" aria-label="Close import" onClick={onClose}>
            <X size={21} />
          </button>
        </div>
        {phase === "pick" && (
          <>
            <div className="ri-sources">
              {sources.map(([key, label, description, Icon, accept]) => (
                <label key={key} className={"ri-choice ri-" + key}>
                  <span className="ri-ico">
                    <Icon size={23} />
                  </span>
                  <span>
                    {label}
                    <small>{description}</small>
                  </span>
                  <ChevronRight size={18} />
                  <input
                    aria-label={label}
                    type="file"
                    accept={accept}
                    capture={key === "camera" ? "environment" : undefined}
                    onChange={(event) => {
                      const file = event.target.files[0];
                      event.target.value = "";
                      if (file) process(key, file);
                    }}
                  />
                </label>
              ))}
            </div>
            <p className="ri-private">
              <ShieldCheck size={18} />
              Read on this device. Files aren’t saved.
            </p>
            {!!before.length && (
              <button onClick={cancel} className="link">
                Back to {before.length} names
              </button>
            )}
          </>
        )}
        {phase === "loading" && (
          <div className="ri-loading" role="status">
            <LoaderCircle size={36} />
            {status}
            <button className="link" onClick={cancel}>
              Cancel
            </button>
          </div>
        )}
        {phase === "photo" && (
          <PhotoEditor
            photo={photo}
            rotate={setPhoto}
            scan={(canvas) => process("scan", canvas)}
          />
        )}
        {phase === "review" && (
          <>
            {spec && (sheets.length > 1 || spec.columns.length > 1) && (
              <div className="ri-options">
                {sheets.length > 1 && (
                  <label>
                    Sheet
                    <select
                      value={sheet}
                      onChange={(e) => selectSheet(sheets, +e.target.value)}
                    >
                      {sheets.map((sheet, i) => (
                        <option key={i} value={i}>
                          {sheet.name}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {spec.columns.length > 1 && (
                  <label>
                    Name column
                    <select
                      value={column}
                      onChange={(e) =>
                        selectSheet(sheets, sheet, +e.target.value)
                      }
                    >
                      {spec.columns.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
            <div className="ri-hint">
              <b>
                {values.length} {values.length === 1 ? "pupil" : "pupils"}
              </b>
              {undo ? (
                <button className="link" onClick={() => update(undo)}>
                  <Undo2 size={16} />
                  Undo
                </button>
              ) : (
                values.some((s) => s.includes(" ")) && (
                  <button
                    className="link"
                    onClick={() => {
                      update(
                        all.map((r) => ({
                          ...r,
                          value: r.value.trim().split(/\s+/)[0],
                        })),
                      );
                      setUndo(all);
                    }}
                  >
                    First names only
                  </button>
                )
              )}
            </div>
            <p className="ri-help">
              {matchCodes
                ? "Match each name to its printed code."
                : "Check spelling. Keep only names or nicknames."}
            </p>
            <div className="ri-rows" ref={list}>
              {all.map(({ id, value }, i) => (
                <div key={id} className="ri-entry">
                  <div>
                    <label htmlFor={id}>{code(i)}</label>
                    <input
                      id={id}
                      autoComplete="off"
                      autoCapitalize="words"
                      spellCheck={false}
                      placeholder="Name"
                      value={value}
                      aria-invalid={!!errors[i]}
                      onChange={(e) =>
                        update(
                          all.map((r) =>
                            r.id === id ? { ...r, value: e.target.value } : r,
                          ),
                        )
                      }
                    />
                    <button
                      className="x"
                      aria-label={"Remove " + code(i)}
                      onClick={() => {
                        update(all.filter((r) => r.id !== id));
                        setUndo(all);
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {errors[i] && <small>{errors[i]}</small>}
                </div>
              ))}
            </div>
            <div className="ri-extras">
              <button
                className="link"
                onClick={() => {
                  update([...all, ...rowsFor([""])]);
                  requestAnimationFrame(() =>
                    list.current
                      ?.querySelector(".ri-entry:last-child input")
                      ?.focus(),
                  );
                }}
              >
                <Plus size={17} />
                Add name
              </button>
              <button
                className="link"
                onClick={() => {
                  setBefore(all);
                  setBatch([]);
                  setSheets([]);
                  stage("pick");
                }}
              >
                <FileInput size={17} />
                Add page
              </button>
            </div>
            {wrongCount ? (
              <p className="error">
                Match all {matchCodes.length} pupil codes.
              </p>
            ) : values.length > 200 ? (
              <p className="error">Use 200 names or fewer per import.</p>
            ) : null}
            <button
              className="primary"
              disabled={!all.length || !!wrongCount || all.length > 200}
              onClick={() => {
                if (firstError >= 0) {
                  list.current.querySelectorAll("input")[firstError].focus();
                  return;
                }
                onUse(values);
              }}
            >
              <Check size={20} />
              {firstError >= 0
                ? "Check highlighted names"
                : "Use " +
                  values.length +
                  (values.length === 1 ? " name" : " names")}
            </button>
          </>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}
