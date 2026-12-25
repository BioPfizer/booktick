import { analyseRows, extractNames } from "./roster";
// Roster data stays in memory. All assets below are static, relative to the Pages site.
const assets = () => new URL("./reader/", document.baseURI).href;
const maxEdge = 2600;
export const maxFile = 25 * 1024 * 1024;

function surface(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error("Close other apps and retry the scan.");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}
export async function photograph(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const ratio = Math.min(
      1,
      maxEdge / Math.max(img.naturalHeight, img.naturalWidth),
    );
    const { canvas, ctx } = surface(
      img.naturalWidth * ratio,
      img.naturalHeight * ratio,
    );
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function turn(photo) {
  const { canvas, ctx } = surface(photo.height, photo.width);
  ctx.translate(photo.height, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(photo, 0, 0);
  return canvas;
}
export function crop(photo, box) {
  const w = photo.width * (box.r - box.l),
    h = photo.height * (box.b - box.t);
  const ratio = Math.min(2, Math.max(1, 1800 / Math.max(w, h)));
  const { canvas, ctx } = surface(w * ratio + 40, h * ratio + 40);
  ctx.drawImage(
    photo,
    photo.width * box.l,
    photo.height * box.t,
    w,
    h,
    20,
    20,
    canvas.width - 40,
    canvas.height - 40,
  );
  return canvas;
}

function textRows(items, viewport) {
  // Read across a baseline, even if the PDF wrote its table column by column.
  const pieces = [];
  for (const item of items) {
    if (!item.str?.trim()) continue;
    const [x, y] = viewport.convertToViewportPoint(
      item.transform[4],
      item.transform[5],
    );
    pieces.push({
      x,
      y,
      w: item.width,
      h: Math.max(item.height, 5),
      text: item.str.trim(),
    });
  }
  if (pieces.length > 18000) throw Error("Choose a smaller PDF.");
  pieces.sort((a, b) => a.y - b.y || a.x - b.x);
  const lines = [];
  for (const part of pieces) {
    const last = lines.at(-1);
    if (
      last &&
      Math.abs(part.y - last[0].y) < Math.min(last[0].h, part.h) * 0.45
    )
      last.push(part);
    else lines.push([part]);
  }
  return lines.map((line) => {
    const row = [];
    let end = -Infinity;
    for (const part of line.sort((a, b) => a.x - b.x)) {
      const gap = part.x - end;
      if (gap > part.h * 1.15) row.push(part.text);
      else row[row.length - 1] += (gap > part.h * 0.11 ? " " : "") + part.text;
      end = part.x + part.w;
    }
    return row;
  });
}

export async function readPages(source, signal, report) {
  let worker, documentJob;
  const root = assets();
  let pageLabel = "";
  const abort = new Promise((_, reject) => {
    signal.addEventListener(
      "abort",
      () => reject(new DOMException("Cancelled", "AbortError")),
      { once: true },
    );
  });
  async function recognise(canvas) {
    report("Starting scanner…");
    if (!worker) {
      const { createWorker } = await import("tesseract.js");
      signal.throwIfAborted();
      worker = await createWorker("eng+msa", 1, {
        workerPath: root + "worker.min.js",
        corePath: root,
        langPath: root,
        workerBlobURL: false,
        cacheMethod: "none",
        errorHandler: () => {},
        logger: (event) => {
          if (event.status === "recognizing text" && !signal.aborted)
            report(
              pageLabel +
                "Reading names · " +
                Math.round(100 * event.progress) +
                "%",
            );
        },
      });
      if (signal.aborted) {
        await worker.terminate();
        signal.throwIfAborted();
      }
      await worker.setParameters({
        tessedit_pageseg_mode: "6",
        preserve_interword_spaces: "1",
        user_defined_dpi: "250",
      });
    }
    const { data } = await worker.recognize(canvas, { rotateAuto: true });
    return data.text
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((s) => [s.trim()]);
  }
  async function run() {
    if (source instanceof HTMLCanvasElement)
      return [{ name: "Scan", rows: await recognise(source) }];
    report("Opening PDF…");
    const pdf = await import("pdfjs-dist/legacy/build/pdf.min.mjs");
    pdf.GlobalWorkerOptions.workerSrc = root + "pdf.worker.min.mjs";
    const data = await source.arrayBuffer();
    signal.throwIfAborted();
    documentJob = pdf.getDocument({
      data,
      cMapUrl: root + "cmaps/",
      cMapPacked: true,
      standardFontDataUrl: root + "standard_fonts/",
      wasmUrl: root + "wasm/",
      isEvalSupported: false,
      maxImageSize: 26000000,
      enableXfa: false,
      verbosity: 0,
    });
    const doc = await documentJob.promise;
    if (doc.numPages > 25) throw Error("Choose a PDF with 25 pages or fewer.");
    const pages = [];
    let total = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted();
      pageLabel =
        doc.numPages > 1 ? "Page " + i + " of " + doc.numPages + " · " : "";
      report(pageLabel + "Reading PDF…");
      const page = await doc.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      const { items } = await page.getTextContent();
      const typed = textRows(items, viewport);
      const letters = typed.filter((row) =>
        row.some((s) => /\p{L}{2}/u.test(s)),
      );
      // A scanned page may still have a selectable page number or heading.
      let scanned = false;
      if (letters.length < 4) {
        const ops = await page.getOperatorList();
        scanned = ops.fnArray.some(
          (op) =>
            op === pdf.OPS.paintImageXObject ||
            op === pdf.OPS.paintInlineImageXObject,
        );
      }
      let pageRows = typed;
      if (!letters.length || scanned) {
        const view = page.getViewport({
          scale: Math.min(
            4,
            maxEdge / Math.max(viewport.width, viewport.height),
          ),
        });
        const { canvas, ctx } = surface(view.width, view.height);
        try {
          await page.render({
            canvas,
            canvasContext: ctx,
            viewport: view,
            annotationMode: pdf.AnnotationMode.DISABLE,
          }).promise;
          signal.throwIfAborted();
          const recognised = await recognise(canvas);
          if (recognised.length) pageRows = recognised;
        } finally {
          canvas.width = canvas.height = 1;
        }
      }
      page.cleanup();
      pages.push(pageRows);
      total += pageRows.length;
      if (total > 3000) throw Error("Choose a shorter list.");
    }
    if (pages.length === 1) return [{ name: "PDF", rows: pages[0] }];
    // A single PDF can mix scanned pages and selectable tables. Detect each
    // page independently so a later header never hides an earlier class list.
    const parts = pages.map((rows) => {
      const { column, start } = analyseRows(rows);
      return extractNames(rows, column, start);
    });
    return [
      {
        name: "PDF",
        rows: parts.flat().map((name) => [name]),
        empty: parts.filter((names) => !names.length).length,
      },
    ];
  }
  try {
    return await Promise.race([run(), abort]);
  } finally {
    await Promise.allSettled([worker?.terminate(), documentJob?.destroy()]);
  }
}
