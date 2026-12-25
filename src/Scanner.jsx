import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  CameraOff,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  Printer,
  QrCode,
  ScanLine,
  Search,
  X,
} from "lucide-react";
import jsQR from "jsqr";
import QRCode from "qrcode";
import "./scanner.css";

const studentCodePrefix = "booktick:student:v1:";
const unknownCodeMessage =
  "This QR code doesn’t match a student in this class.";

function normalizeName(name) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase();
}

function decodeFrame(
  context,
  source,
  width,
  height,
  maxSize,
  inversionAttempts,
) {
  if (!width || !height) return null;

  const scale = Math.min(1, maxSize / Math.max(width, height));
  const scanWidth = Math.max(1, Math.round(width * scale));
  const scanHeight = Math.max(1, Math.round(height * scale));
  if (
    context.canvas.width !== scanWidth ||
    context.canvas.height !== scanHeight
  ) {
    context.canvas.width = scanWidth;
    context.canvas.height = scanHeight;
  }

  context.drawImage(source, 0, 0, scanWidth, scanHeight);
  const frame = context.getImageData(0, 0, scanWidth, scanHeight);
  return (
    jsQR(frame.data, scanWidth, scanHeight, { inversionAttempts })?.data ?? null
  );
}

function cameraErrorMessage(error) {
  if (error.name === "NotAllowedError" || error.name === "SecurityError") {
    return "Camera access was blocked. Allow it in your browser settings, or upload a QR photo.";
  }
  if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
    return "No camera was found. You can upload a QR photo or find the student below.";
  }
  if (error.name === "NotReadableError") {
    return "The camera couldn’t start. Close other apps using it, then try again.";
  }
  return "The camera couldn’t start. You can upload a QR photo or find the student below.";
}

function Modal({
  title,
  icon: Icon,
  subtitle,
  className = "",
  onClose,
  children,
}) {
  const headingId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.querySelector(".sc-close").focus({ preventScroll: true });

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = [
        ...dialog.querySelectorAll(
          "button:not(:disabled), input:not(:disabled), a[href]",
        ),
      ].filter((element) => element.getClientRects().length > 0);
      const first = focusable[0];
      const last = focusable.at(-1);
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);

  return createPortal(
    <div
      className={`sc-overlay ${className}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="sc-modal"
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
      >
        <header className="sc-header">
          <div className="sc-header-icon">
            <Icon size={24} aria-hidden="true" />
          </div>
          <div className="sc-heading">
            <h2 id={headingId}>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            className="sc-close"
            type="button"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={21} aria-hidden="true" />
          </button>
        </header>
        {children}
      </section>
    </div>,
    document.body,
  );
}

export function Scanner({
  students,
  assignment,
  onSelect,
  onClose,
  resumeCamera = false,
}) {
  const videoRef = useRef(null);
  const fileRef = useRef(null);
  const selectedRef = useRef(false);
  const uploadRequest = useRef(0);
  const [cameraRequested, setCameraRequested] = useState(resumeCamera);
  const [cameraReady, setCameraReady] = useState(false);
  const [readingPhoto, setReadingPhoto] = useState(false);
  const [message, setMessage] = useState("");
  const [query, setQuery] = useState("");

  const selectStudent = useCallback(
    (studentId) => {
      if (selectedRef.current) return;
      selectedRef.current = true;
      uploadRequest.current += 1;
      setCameraRequested(false);
      onSelect(studentId, cameraReady);
    },
    [onSelect, cameraReady],
  );

  const processCode = useCallback(
    (code) => {
      const id = code.startsWith(studentCodePrefix)
        ? code.slice(studentCodePrefix.length)
        : "";
      const student =
        id && students.find((candidate) => String(candidate.id) === id);

      if (student) selectStudent(student.id);
      else setMessage(unknownCodeMessage);
    },
    [selectStudent, students],
  );

  const processCodeRef = useRef(processCode);

  useEffect(() => {
    processCodeRef.current = processCode;
  }, [processCode]);

  useEffect(
    () => () => {
      uploadRequest.current += 1;
    },
    [],
  );

  useEffect(() => {
    if (!cameraRequested) return;

    const video = videoRef.current;
    let stream;
    let animationFrame;
    let disposed = false;
    let lastScanTime = 0;
    let lastCode = null;

    async function startCamera() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: "environment" } },
        });
        if (disposed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        video.srcObject = stream;
        await video.play();
        if (disposed) return;

        const context = document
          .createElement("canvas")
          .getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Canvas is unavailable");

        setCameraReady(true);
        function scan(time) {
          if (disposed || selectedRef.current) return;

          if (
            time - lastScanTime >= 140 &&
            video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA
          ) {
            lastScanTime = time;
            try {
              const code = decodeFrame(
                context,
                video,
                video.videoWidth,
                video.videoHeight,
                640,
                "dontInvert",
              );
              if (code && code !== lastCode) processCodeRef.current(code);
              lastCode = code;
            } catch {
              setMessage(
                "The camera feed couldn’t be scanned. Try uploading a QR photo.",
              );
              setCameraReady(false);
              setCameraRequested(false);
              return;
            }
          }

          animationFrame = requestAnimationFrame(scan);
        }

        animationFrame = requestAnimationFrame(scan);
      } catch (error) {
        if (disposed) return;
        setMessage(cameraErrorMessage(error));
        setCameraReady(false);
        setCameraRequested(false);
      }
    }

    startCamera();
    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      stream?.getTracks().forEach((track) => track.stop());
      video.srcObject = null;
    };
  }, [cameraRequested]);

  function toggleCamera() {
    setMessage("");
    if (cameraRequested) {
      setCameraReady(false);
      setCameraRequested(false);
    } else if (navigator.mediaDevices?.getUserMedia) {
      setCameraRequested(true);
    } else {
      setMessage(
        "Camera access is unavailable in this browser. Use a QR photo or find the student below.",
      );
    }
  }

  async function uploadPhoto(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    const request = ++uploadRequest.current;
    setCameraRequested(false);
    setCameraReady(false);
    setReadingPhoto(true);
    setMessage("");

    const url = URL.createObjectURL(file);
    try {
      const photo = new Image();
      photo.src = url;
      await photo.decode();
      if (uploadRequest.current !== request) return;

      const context = document
        .createElement("canvas")
        .getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Canvas is unavailable");

      const code = decodeFrame(
        context,
        photo,
        photo.naturalWidth,
        photo.naturalHeight,
        1600,
        "attemptBoth",
      );
      setReadingPhoto(false);
      if (code) processCode(code);
      else
        setMessage(
          "No QR code was found. Try a sharp, well-lit photo of the whole label.",
        );
    } catch {
      if (uploadRequest.current !== request) return;
      setReadingPhoto(false);
      setMessage("This photo couldn’t be opened. Try a JPG or PNG image.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const searchWords = normalizeName(query).trim().split(/\s+/).filter(Boolean);
  const matches = students.filter((student) => {
    const name = normalizeName(student.name + " " + student.code);
    return searchWords.every((word) => name.includes(word));
  });
  const context = [assignment?.subject, assignment?.title]
    .filter(Boolean)
    .join(" · ");

  return (
    <Modal
      title="Scan student QR"
      icon={ScanLine}
      subtitle={context}
      onClose={onClose}
    >
      <div className="sc-content">
        <div
          className={`sc-viewfinder${cameraReady ? " sc-viewfinder-live" : ""}`}
        >
          <video ref={videoRef} autoPlay playsInline muted aria-hidden="true" />
          {cameraReady ? (
            <div className="sc-reticle" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
          ) : (
            <div className="sc-viewfinder-prompt">
              {cameraRequested || readingPhoto ? (
                <LoaderCircle
                  className="sc-spinner"
                  size={32}
                  aria-hidden="true"
                />
              ) : (
                <QrCode size={32} aria-hidden="true" />
              )}
              <p role="status">
                {cameraRequested
                  ? "Starting camera…"
                  : readingPhoto
                    ? "Reading photo…"
                    : "Scan the label on a student’s book"}
              </p>
            </div>
          )}
        </div>
        <div className="sc-actions">
          <button
            className="sc-button sc-primary"
            type="button"
            onClick={toggleCamera}
            disabled={readingPhoto}
          >
            {cameraRequested ? (
              <CameraOff size={18} aria-hidden="true" />
            ) : (
              <Camera size={18} aria-hidden="true" />
            )}
            {cameraRequested ? "Stop camera" : "Start camera"}
          </button>
          <button
            className="sc-button sc-secondary"
            type="button"
            onClick={() => fileRef.current.click()}
            disabled={readingPhoto}
          >
            <ImagePlus size={18} aria-hidden="true" /> Upload photo
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={uploadPhoto}
          />
        </div>
        {message && (
          <p className="sc-message" role="status">
            {message}
          </p>
        )}

        <section className="sc-lookup" aria-label="Student lookup">
          <h3>Find a pupil</h3>
          <label className="sc-search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              aria-label="Name or code"
              placeholder="Name or code"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {matches.length ? (
            <ul className="sc-results">
              {matches.map((student) => (
                <li key={student.id}>
                  <button
                    type="button"
                    className="sc-student"
                    onClick={() => selectStudent(student.id)}
                  >
                    <span>
                      {student.name}
                      {student.alias ? " · " + student.code : ""}
                    </span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sc-empty" role="status">
              {students.length
                ? "No students match your search."
                : "There are no students in this class yet."}
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}

function LabelCode({ studentId }) {
  const { modules } = QRCode.create(`${studentCodePrefix}${studentId}`, {
    errorCorrectionLevel: "M",
  });
  const padding = 4;
  const size = modules.size + padding * 2;
  let path = "";

  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      if (modules.get(row, column))
        path += `M${column + padding} ${row + padding}h1v1h-1z`;
    }
  }

  return (
    <svg
      className="sc-label-code"
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#111" />
    </svg>
  );
}

export function Labels({ students, className, onClose }) {
  return (
    <Modal
      title="Student QR labels"
      icon={QrCode}
      subtitle={className}
      className="sc-labels-overlay"
      onClose={onClose}
    >
      <div className="sc-content sc-labels-content">
        <div className="sc-print-actions">
          <p>Print one label per student and stick it on their book.</p>
          <button
            className="sc-button sc-primary"
            type="button"
            onClick={() => window.print()}
            disabled={!students.length}
          >
            <Printer size={18} aria-hidden="true" /> Print labels
          </button>
        </div>
        <div className="sc-print-sheet">
          <h2 className="sc-print-title">
            {className
              ? `${className} · Student QR labels`
              : "Student QR labels"}
          </h2>
          {students.length ? (
            <ul className="sc-label-grid">
              {students.map((student) => (
                <li className="sc-label" key={student.id}>
                  <LabelCode studentId={student.id} />
                  <span>{student.code}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sc-empty">There are no students in this class yet.</p>
          )}
        </div>
      </div>
    </Modal>
  );
}
