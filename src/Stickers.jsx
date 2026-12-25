import { useEffect, useId, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Printer, Search } from "lucide-react";
import QRCode from "qrcode";

export const studentCodePrefix = "booktick:student:v1:";

const columns = 4;
const rows = 6;
const labelsPerPage = columns * rows;
const labelWidth = 46;
const labelHeight = 42;
const labelGap = 2;
const pageWidth = columns * labelWidth + (columns - 1) * labelGap;
const pageHeight = rows * labelHeight + (rows - 1) * labelGap;
const copyOptions = Array.from({ length: 20 }, (_, index) => index + 1);

function normalize(text) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

export function matchingStudents(students, query) {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean);
  return students.filter(({ name, code }) => {
    const text = normalize(`${name ?? ""} ${code ?? ""}`);
    return words.every((word) => text.includes(word));
  });
}

function qrGeometry(studentId) {
  const { modules } = QRCode.create(`${studentCodePrefix}${studentId}`, {
    errorCorrectionLevel: "M",
  });
  const padding = 4;
  const size = modules.size + padding * 2;
  let path = "";

  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      if (modules.get(row, column)) {
        path += `M${column + padding} ${row + padding}h1v1h-1z`;
      }
    }
  }
  return { size, path };
}

function StickerPreview({ student }) {
  const { size, path } = useMemo(() => qrGeometry(student.id), [student.id]);
  return (
    <aside className="sc-sticker-preview" aria-label="Sticker preview">
      <div className="sc-label">
        <svg
          className="sc-label-code"
          viewBox={`0 0 ${size} ${size}`}
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <rect width={size} height={size} fill="#fff" />
          <path d={path} fill="#111" />
        </svg>
        <span>{student.code}</span>
      </div>
    </aside>
  );
}

function StickerSheets({ students, copies, pageCount }) {
  const symbolPrefix = useId();
  const total = students.length * copies;

  return (
    <div className="sc-print-sheet" aria-hidden="true">
      <svg className="sc-print-symbols" width="0" height="0">
        <defs>
          {students.map((student, index) => {
            const { size, path } = qrGeometry(student.id);
            return (
              <g id={`${symbolPrefix}-${index}`} key={student.id}>
                <rect
                  x="0.15"
                  y="0.15"
                  width={labelWidth - 0.3}
                  height={labelHeight - 0.3}
                  fill="none"
                  stroke="#999"
                  strokeWidth="0.18"
                  strokeDasharray="1 1.1"
                />
                <svg
                  x={(labelWidth - 29) / 2}
                  y="3"
                  width="29"
                  height="29"
                  viewBox={`0 0 ${size} ${size}`}
                  shapeRendering="crispEdges"
                >
                  <rect width={size} height={size} fill="#fff" />
                  <path d={path} fill="#111" />
                </svg>
                <text
                  x={labelWidth / 2}
                  y="37.2"
                  textAnchor="middle"
                  fill="#111"
                  fontSize="3.25"
                  fontFamily="Arial, sans-serif"
                  fontWeight="600"
                >
                  {student.code}
                </text>
              </g>
            );
          })}
        </defs>
      </svg>
      {Array.from({ length: pageCount }, (_, page) => {
        const first = page * labelsPerPage;
        const quantity = Math.min(labelsPerPage, total - first);

        return (
          <svg
            className="sc-sticker-page"
            viewBox={`0 0 ${pageWidth} ${pageHeight}`}
            key={page}
          >
            {Array.from({ length: quantity }, (_, slot) => (
              <use
                key={slot}
                href={`#${symbolPrefix}-${Math.floor((first + slot) / copies)}`}
                x={(slot % columns) * (labelWidth + labelGap)}
                y={Math.floor(slot / columns) * (labelHeight + labelGap)}
              />
            ))}
          </svg>
        );
      })}
    </div>
  );
}

export function StickerPicker({ students, initialIds }) {
  const [selected, setSelected] = useState(
    () => new Set((initialIds ?? students.map(({ id }) => id)).map(String)),
  );
  const [copies, setCopies] = useState(1);
  const [query, setQuery] = useState("");
  const [printing, setPrinting] = useState(false);
  const visible = useMemo(
    () => matchingStudents(students, query),
    [students, query],
  );
  const included = useMemo(
    () => students.filter(({ id }) => selected.has(String(id))),
    [students, selected],
  );
  const allSelected = included.length === students.length;
  const labelCount = included.length * copies;
  const pageCount = Math.ceil(labelCount / labelsPerPage);

  useEffect(() => {
    function prepare() {
      flushSync(() => setPrinting(true));
    }
    function finish() {
      setPrinting(false);
    }

    window.addEventListener("beforeprint", prepare);
    window.addEventListener("afterprint", finish);
    return () => {
      window.removeEventListener("beforeprint", prepare);
      window.removeEventListener("afterprint", finish);
    };
  }, []);

  function toggle(id) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function print() {
    flushSync(() => setPrinting(true));
    window.print();
  }

  return (
    <>
      <div className="sc-content sc-labels-content">
        <div className="sc-sticker-controls">
          <label className="sc-sticker-copies">
            Copies per pupil
            <select
              value={copies}
              onChange={(event) => setCopies(Number(event.target.value))}
            >
              {copyOptions.map((count) => (
                <option key={count}>{count}</option>
              ))}
            </select>
          </label>
          <button
            className="sc-button sc-secondary"
            type="button"
            onClick={() =>
              setSelected(
                new Set(
                  allSelected ? [] : students.map(({ id }) => String(id)),
                ),
              )
            }
            disabled={!students.length}
          >
            {allSelected && students.length ? "Clear selection" : "Select all"}
          </button>
        </div>
        <div className="sc-sticker-body">
          <div className="sc-sticker-picker">
            <label className="sc-search">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                aria-label="Search pupils"
                placeholder="Name or code"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            {visible.length ? (
              <ul className="sc-results sc-sticker-roster" aria-label="Pupils">
                {visible.map((student) => (
                  <li key={student.id}>
                    <label className="sc-roster-option">
                      <input
                        type="checkbox"
                        checked={selected.has(String(student.id))}
                        onChange={() => toggle(String(student.id))}
                      />
                      <span>
                        {student.name || student.code}
                        {student.name &&
                          student.code &&
                          student.name !== student.code && (
                            <small>{student.code}</small>
                          )}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sc-empty" role="status">
                {students.length ? "No matching pupils." : "No pupils yet."}
              </p>
            )}
          </div>
          {included.length > 0 && <StickerPreview student={included[0]} />}
        </div>
        <div className="sc-print-actions">
          <p className="sc-label-total" role="status">
            <strong>
              {labelCount.toLocaleString()}{" "}
              {labelCount === 1 ? "label" : "labels"}
            </strong>
            <small>
              {pageCount.toLocaleString()} A4{" "}
              {pageCount === 1 ? "sheet" : "sheets"}
            </small>
          </p>
          <button
            className="sc-button sc-primary"
            type="button"
            onClick={print}
            disabled={!labelCount}
          >
            <Printer size={18} aria-hidden="true" /> Print labels
          </button>
        </div>
      </div>
      {printing && labelCount > 0 && (
        <StickerSheets
          students={included}
          copies={copies}
          pageCount={pageCount}
        />
      )}
    </>
  );
}
