import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ImagePlus, StickyNote, Trash2, X } from "lucide-react";
import "./note.css";

async function compressPhoto(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();

  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    if (!context || !image.naturalWidth || !image.naturalHeight) {
      throw new Error("Unable to read photo");
    }

    function encode(maxEdge, quality) {
      const scale = Math.min(
        1,
        maxEdge / Math.max(image.naturalWidth, image.naturalHeight),
      );
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/jpeg", quality);
    }

    const photo = encode(1600, 0.82);
    return photo.length <= 560_000 ? photo : encode(1280, 0.74);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function Note({ note, onSave, onClose, student, assignment }) {
  const [text, setText] = useState(note?.text ?? "");
  const [approved, approve] = useState(!!student.photoPermission);
  const [photo, setPhoto] = useState(note?.photo ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const dialog = useRef(null);
  const camera = useRef(null);
  const library = useRef(null);
  const closeButton = useRef(null);
  const takePhotoButton = useRef(null);
  const keepButton = useRef(null);
  const uploadVersion = useRef(0);
  const titleId = useId();
  const trimmedText = text.trim();
  const hasNote = Boolean(note?.text || note?.photo);

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    closeButton.current.focus({ preventScroll: true });
    return () => {
      uploadVersion.current += 1;
      element.close();
    };
  }, []);

  useLayoutEffect(() => {
    if (deleting) keepButton.current.focus();
  }, [deleting]);

  async function readPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !approved) return;

    const version = ++uploadVersion.current;
    setBusy(true);
    setError("");
    try {
      const nextPhoto = await compressPhoto(file);
      if (version === uploadVersion.current) setPhoto(nextPhoto);
    } catch {
      if (version === uploadVersion.current) {
        setError("Couldn’t open that photo. Try a JPEG or PNG.");
      }
    } finally {
      if (version === uploadVersion.current) setBusy(false);
    }
  }

  function save(event) {
    event.preventDefault();
    if (busy || deleting || (!trimmedText && !photo)) return;
    onSave(
      { text: trimmedText, photo },
      !!photo && approved && !student.photoPermission,
    );
    onClose();
  }

  function removeNote() {
    onSave(null);
    onClose();
  }

  return createPortal(
    <dialog
      ref={dialog}
      className="nt-dialog"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <form className="nt-form" onSubmit={save}>
        <header className="nt-header">
          <span className="nt-heading-icon">
            <StickyNote size={23} aria-hidden="true" />
          </span>
          <div>
            <h2 id={titleId}>Note &amp; photo</h2>
            <p>
              {student.name} · {assignment.title}
            </p>
          </div>
          <button
            ref={closeButton}
            className="nt-icon-button"
            type="button"
            onClick={onClose}
            aria-label="Close note"
          >
            <X size={21} aria-hidden="true" />
          </button>
        </header>

        <label className="nt-field">
          <span>Note</span>
          <textarea
            placeholder="Work only. No names or IDs."
            maxLength={500}
            rows={3}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </label>

        <div className="nt-field">
          <span>Photo · Work only, no names or faces</span>
          {!student.photoPermission && (
            <label className="guardian">
              <input
                type="checkbox"
                checked={approved}
                disabled={busy}
                onChange={(e) => {
                  approve(e.target.checked);
                  if (!e.target.checked) setPhoto("");
                }}
              />
              Guardian permission on file for work photos
            </label>
          )}
          {photo && (
            <div className="nt-preview">
              <img src={photo} alt="Attached homework photo" />
              <button
                className="nt-icon-button"
                type="button"
                aria-label="Remove photo"
                disabled={busy}
                onClick={() => {
                  setPhoto("");
                  setError("");
                  takePhotoButton.current.focus();
                }}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="nt-photo-actions">
            <button
              ref={takePhotoButton}
              className="nt-button nt-glass"
              type="button"
              disabled={busy || !approved}
              onClick={() => camera.current.click()}
            >
              <Camera size={20} aria-hidden="true" /> Take photo
            </button>
            <button
              className="nt-button nt-glass"
              type="button"
              disabled={busy || !approved}
              onClick={() => library.current.click()}
            >
              <ImagePlus size={20} aria-hidden="true" /> Choose photo
            </button>
          </div>
          <input
            ref={camera}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={readPhoto}
            hidden
          />
          <input
            ref={library}
            type="file"
            accept="image/*"
            onChange={readPhoto}
            hidden
          />
          {busy && (
            <p className="nt-message" role="status">
              Preparing photo…
            </p>
          )}
          {error && (
            <p className="nt-message nt-error" role="alert">
              {error}
            </p>
          )}
        </div>

        {deleting ? (
          <div
            className="nt-delete-confirm"
            role="group"
            aria-label="Delete note confirmation"
          >
            <p>Delete this note{note?.photo ? " and photo" : ""}?</p>
            <div className="nt-footer">
              <button
                ref={keepButton}
                className="nt-button nt-glass"
                type="button"
                onClick={() => {
                  setDeleting(false);
                  closeButton.current.focus({ preventScroll: true });
                }}
              >
                Keep note
              </button>
              <button
                className="nt-button nt-danger"
                type="button"
                onClick={removeNote}
              >
                Delete
              </button>
            </div>
          </div>
        ) : (
          <div className="nt-footer">
            {hasNote && (
              <button
                className="nt-button nt-danger-text"
                type="button"
                onClick={() => setDeleting(true)}
              >
                <Trash2 size={18} aria-hidden="true" /> Delete note
              </button>
            )}
            <button
              className="nt-button nt-primary"
              type="submit"
              disabled={busy || (!trimmedText && !photo)}
            >
              Save note
            </button>
          </div>
        )}
      </form>
    </dialog>,
    document.body,
  );
}
