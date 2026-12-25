import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cpSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Keep every worker and recognition model on the same origin, including dev.
function stageReaders() {
  const folder = fileURLToPath(new URL("./public/reader/", import.meta.url));
  mkdirSync(folder, { recursive: true });
  const copy = (source, target) =>
    cpSync(
      fileURLToPath(new URL("./node_modules/" + source, import.meta.url)),
      folder + target,
      { recursive: true },
    );
  for (const mode of ["", "simd-", "relaxedsimd-"]) {
    const file = "tesseract-core-" + mode + "lstm.wasm.js";
    copy("tesseract.js-core/" + file, file);
  }
  for (const lang of ["eng", "msa"]) {
    const file = lang + ".traineddata.gz";
    copy("@tesseract.js-data/" + lang + "/4.0.0_best_int/" + file, file);
  }
  for (const file of ["worker.min.js", "worker.min.js.LICENSE.txt"])
    copy("tesseract.js/dist/" + file, file);
  copy("tesseract.js/LICENSE.md", "tesseract-LICENSE.md");
  copy("pdfjs-dist/legacy/build/pdf.worker.min.mjs", "pdf.worker.min.mjs");
  for (const dir of ["cmaps", "standard_fonts", "wasm"])
    copy("pdfjs-dist/" + dir, dir);
  for (const [pkg, name] of [
    ["pdfjs-dist", "pdf"],
    ["tesseract.js-core", "ocr"],
    ["@e965/xlsx", "sheets"],
  ])
    copy(pkg + "/LICENSE", name + "-LICENSE.txt");
}
export default defineConfig({
  base: "./",
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "firebase-auth", test: /node_modules[\\/]@?firebase[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [react(), { name: "stage-readers", configResolved: stageReaders }],
});
