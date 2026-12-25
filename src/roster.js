const FILE_LIMIT = 12 * 1024 * 1024;
const ARCHIVE_LIMIT = 48 * 1024 * 1024;
const SHEET_LIMIT = 24;
const ROW_LIMIT = 2500;
const COLUMN_LIMIT = 80;
const CELL_LIMIT = 240_000;
const CELL_LENGTH = 500;

const invalidWorkbook =
  "Couldn’t read this workbook. Try saving a new .xlsx or .xls copy in Excel.";
const oversizedWorkbook =
  "This workbook is too large. Save the class roster in a smaller workbook and try again.";

function checkZip(view) {
  const centralDirectoryEnd = 0x06054b50;
  let end = view.byteLength - 4;
  const searchLimit = Math.max(0, view.byteLength - 65_557);
  while (
    end >= searchLimit &&
    view.getUint32(end, true) !== centralDirectoryEnd
  )
    end--;
  if (end < searchLimit || end + 22 > view.byteLength)
    throw new Error(invalidWorkbook);

  const entries = view.getUint16(end + 10, true);
  const directorySize = view.getUint32(end + 12, true);
  const directoryOffset = view.getUint32(end + 16, true);
  const directoryEnd = directoryOffset + directorySize;
  if (entries > 2000) throw new Error(oversizedWorkbook);
  if (
    view.getUint32(end + 4, true) !== 0 ||
    view.getUint16(end + 8, true) !== entries ||
    directoryEnd > end ||
    end + 22 + view.getUint16(end + 20, true) !== view.byteLength
  )
    throw new Error(invalidWorkbook);

  let expandedSize = 0;
  let entry = directoryOffset;
  for (let i = 0; i < entries; i++) {
    if (
      entry + 46 > directoryEnd ||
      view.getUint32(entry, true) !== 0x02014b50
    ) {
      throw new Error(invalidWorkbook);
    }
    const compressed = view.getUint32(entry + 20, true);
    const expanded = view.getUint32(entry + 24, true);
    const local = view.getUint32(entry + 42, true);
    const nameLength = view.getUint16(entry + 28, true);
    const extraLength = view.getUint16(entry + 30, true);
    const commentLength = view.getUint16(entry + 32, true);
    const extraStart = entry + 46 + nameLength;
    entry = extraStart + extraLength + commentLength;
    if (
      entry > directoryEnd ||
      local + 30 > directoryOffset ||
      view.getUint32(local, true) !== 0x04034b50
    ) {
      throw new Error(invalidWorkbook);
    }

    const localNameLength = view.getUint16(local + 26, true);
    const localExtraLength = view.getUint16(local + 28, true);
    const localExtraStart = local + 30 + localNameLength;
    if (localExtraStart + localExtraLength + compressed > directoryOffset)
      throw new Error(invalidWorkbook);
    const localCompressed = view.getUint32(local + 18, true);
    const localExpanded = view.getUint32(local + 22, true);
    if (
      (localCompressed && localCompressed !== compressed) ||
      (localExpanded && localExpanded !== expanded)
    ) {
      throw new Error(invalidWorkbook);
    }

    // ZIP64 extra fields can override the sizes in the regular ZIP headers.
    for (const [offset, length] of [
      [extraStart, extraLength],
      [localExtraStart, localExtraLength],
    ]) {
      const last = offset + length;
      for (let field = offset; field + 4 <= last;) {
        if (view.getUint16(field, true) === 1)
          throw new Error(oversizedWorkbook);
        field += 4 + view.getUint16(field + 2, true);
      }
    }
    expandedSize += expanded;
    if (expandedSize > ARCHIVE_LIMIT) throw new Error(oversizedWorkbook);
  }
}

export async function readWorkbook(file) {
  const kind = /\.(xlsx|xls)$/i.exec(file?.name ?? "")?.[1].toLowerCase();
  if (!kind) throw new Error("Choose an Excel file ending in .xlsx or .xls.");
  if (!Number.isFinite(file.size) || file.size === 0)
    throw new Error(invalidWorkbook);
  if (file.size > FILE_LIMIT) throw new Error(oversizedWorkbook);

  const bytes = await file.arrayBuffer();
  if (bytes.byteLength < 8) throw new Error(invalidWorkbook);
  if (bytes.byteLength > FILE_LIMIT) throw new Error(oversizedWorkbook);
  const view = new DataView(bytes);
  const signature = view.getUint32(0, true);
  if (kind === "xlsx") {
    if (signature !== 0x04034b50) throw new Error(invalidWorkbook);
    checkZip(view);
  } else {
    const compound =
      signature === 0xe011cfd0 && view.getUint32(4, true) === 0xe11ab1a1;
    const biff = [0x0009, 0x0209, 0x0409, 0x0809].includes(
      view.getUint16(0, true),
    );
    if (!compound && !biff) throw new Error(invalidWorkbook);
  }

  const { read, utils } = await import("@e965/xlsx");
  const parse = (options) => {
    try {
      return read(bytes, { type: "array", ...options });
    } catch {
      throw new Error(invalidWorkbook);
    }
  };
  const { SheetNames } = parse({ bookSheets: true });
  if (!SheetNames?.length)
    throw new Error("This workbook has no sheets to import.");
  if (SheetNames.length > SHEET_LIMIT) throw new Error(oversizedWorkbook);

  const { Sheets } = parse({
    dense: true,
    sheetRows: ROW_LIMIT + 1,
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
  });
  let cells = 0;
  return SheetNames.map((name) => {
    const sheet = Sheets[name];
    const reference = sheet?.["!fullref"] ?? sheet?.["!ref"];
    if (!reference) return { name, rows: [] };

    const { e: end } = utils.decode_range(reference);
    const height = end.r + 1;
    const width = end.c + 1;
    if (height < 1 || width < 1) throw new Error(invalidWorkbook);
    cells += height * width;
    if (height > ROW_LIMIT || width > COLUMN_LIMIT || cells > CELL_LIMIT) {
      throw new Error(oversizedWorkbook);
    }

    const raw = utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: true,
      range: { s: { r: 0, c: 0 }, e: end },
    });
    const rows = raw.map((row) =>
      row.map((cell) => String(cell).slice(0, CELL_LENGTH)),
    );
    return { name, rows };
  });
}

function cellText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060\ufeff]/g, "");
}

function key(value) {
  return cellText(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function nameHeader(text) {
  if (
    /\b(?:ibu|bapa|penjaga|wali|guru|parent|guardian|teacher|sekolah|school|kelas|class)\b/.test(
      text,
    )
  )
    return 0;
  const strong =
    /^(?:nama (?:penuh )?(?:murid|pelajar|siswa|peserta)|(?:full )?(?:students?|pupils?|learners?)(?: s)?(?: full)? names?|(?:full )?names? of (?:the )?(?:students?|pupils?))\b/.exec(
      text,
    );
  const full = /^(?:nama penuh|full name)\b/.exec(text);
  const match = strong ?? full;
  if (match) {
    const suffix = text.slice(match[0].length).trim();
    if (
      !suffix ||
      /^(?:nama|name|full name|student|pupil|pelajar|peserta|as|according|seperti|mengikut|huruf|mykad|mykid|ic|print|printed|required|optional)\b/.test(
        suffix,
      )
    ) {
      return strong ? 3 : 2;
    }
  }
  return /^(?:nama|name|names|student|pupil|murid|pelajar)(?:\s+(?:nama|name|names|student|pupil|murid|pelajar))*$/.test(
    text,
  )
    ? 1
    : 0;
}

const metadataHeader =
  /^(?:bil(?:angan)?|no|no siri|number|index|id|student id|student code|kod murid|nomor|birth date|date of birth|dob|tarikh lahir|age|umur|jantina|gender|sex|kelas|class|kaum|bangsa|agama|race|religion|nationality|warganegara|alamat|address|phone|telephone|telefon|email|e mel|e mail|no ?(?:ic|k p|kp|kad pengenalan|telefon|tel|hp)|ic|mykad|mykid|kad pengenalan|nama (?:ibu|bapa|penjaga|guru)|(?:parent|guardian|teacher) name)$/;
const nonNameValue =
  /^(?:(?:no|n a|n a n|na|none|nil|kosong|unknown|tiada|blank|total|jumlah|subtotal|malaysia)|(?:lelaki|perempuan|male|female|hadir|absent|present|tidak hadir|aktif|active|inactive|melayu|malay|chinese|cina|indian|india|islam|muslim|buddha|hindu|christian|kristian))$/;
const titleLine =
  /^(?:senarai|jadual|daftar|rekod|maklumat|kehadiran|pendaftaran|sekolah|sk|smk|sjkc|sjkt|sjk c|sjk t|halaman|muka surat|page|jumlah|total|kelas|class|grade|tahun|tingkatan|year|guru kelas|class teacher|disediakan|disemak|dicetak|laporan|tandatangan|signature|printed|updated|roster|attendance|register|form|list of|(?:student|pupil|class|school) (?:roster|list|register|attendance|information|details))\b/;
const combinedHeader =
  /^(?:(?:bil|bilangan|no|nombor|number)\s+)?(?:nama(?:\s+(?:murid|pelajar|penuh))?|(?:student |pupil |full )?name)\s+(?:nombor|no|id|gender|jantina|date|tarikh|dob|class|kelas|ic|kad)\b/;
const addressStart =
  /^(?:alamat|address|jalan|jln|lorong|lrg|persiaran|taman|tmn|kampung|kg|bandar|pangsapuri|apartment|kondo|kondominium|flat|blok|block|unit|lot|poskod|postcode|postal code|street|avenue|road|lane)\b/i;
const numberedAddress =
  /^(?:no\.?\s*)?\d+[a-z]?(?:[-/]\d+[a-z]?)?\s+.*\b(?:street|st|road|rd|avenue|ave|lane|ln|drive|court|crescent|boulevard)\.?\s*(?:[,;]|$)/i;
const addressSuffix =
  /(?:[,;]\s*(?:\d+[a-z]?\s+)?|\s+\d+[a-z]?\s+)(?:jalan|jln|lorong|lrg|persiaran|taman|tmn|kampung|kg|bandar|pangsapuri|apartment|blok|block|lot|street|avenue|road|lane)\b/i;
const privateSuffix =
  /(?:^|\s|[,;])(?:(?:n[o0]\.?|nombor)\s*(?:k\s*\/?\s*p|ic|mykad|mykid|tel(?:efon)?|hp|kad pengenalan)|kad pengenalan|mykad|mykid|tel(?:efon)?|phone(?: number)?|e-?mail|e-mel|tarikh lahir|date of birth|alamat|address)\s*(?=[:=]|\+?\d)/i;
const months =
  "jan(?:uary|uari)?|feb(?:ruary|ruari)?|mar(?:ch)?|mac|apr(?:il)?|may|mei|jun(?:e)?|jul(?:y|ai)?|aug(?:ust)?|ogos|sep(?:tember)?|oct(?:ober)?|okt(?:ober)?|nov(?:ember)?|dec(?:ember)?|dis(?:ember)?";
const dateWords = new RegExp(
  `\\b(?:\\d{1,2}\\s+(?:${months})\\s*,?\\s*\\d{2,4}|(?:${months})\\s+\\d{1,2}\\s*,?\\s*\\d{2,4})\\b`,
  "gi",
);
const privateValues = [
  /[^\s@,;|<>()]+@[^\s@,;|<>()]+\.[^\s@,;|<>()]+/g,
  dateWords,
  /\b(?:\d{1,4}[/.–-]\d{1,2}[/.–-]\d{1,4}|\d{6}\s*[–-]\s*\d{2}\s*[–-]\s*\d{4})\b/g,
  /(?:\+|\b)\d(?:[\t ().–-]*\d){6,14}\b/g,
];

function looksLikeLabel(text) {
  return (
    Boolean(nameHeader(text)) ||
    metadataHeader.test(text) ||
    nonNameValue.test(text) ||
    titleLine.test(text) ||
    combinedHeader.test(text) ||
    addressStart.test(text)
  );
}

function cleanCell(value) {
  let text = value.trim().replace(/^[\s•●▪*#]+/, "");
  if (looksLikeLabel(key(text)) || numberedAddress.test(text)) return "";
  text = text.replace(
    /^\(?\d{1,4}\)?\s*[.)#:–—-]\s*|^\(\d{1,4}\)\s*|^\d{1,4}\s+(?=\p{L})/u,
    "",
  );
  if (looksLikeLabel(key(text))) return "";

  const address = text.search(addressSuffix);
  if (address >= 0) text = text.slice(0, address);
  const detail = text.search(privateSuffix);
  if (detail >= 0) text = text.slice(0, detail);

  // The first private value after a name starts the other fields in an OCR row.
  // Private values before the name can instead be removed individually.
  for (const pattern of privateValues) {
    const first = text.search(pattern);
    if (first > 0 && /\p{L}/u.test(text.slice(0, first)))
      text = text.slice(0, first);
    text = text.replace(pattern, " ");
  }
  text = text
    .replace(/\(\s*\)/g, " ")
    .replace(/\(\s*$/, "")
    .replace(/^[\s,.:–—-]+|[\s,;:–—-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (
    text.length > 120 ||
    text.split(" ").length > 14 ||
    looksLikeLabel(key(text))
  )
    return "";
  if (!/^(?=.*\p{L})[\p{L}\p{M}\u200c\u200d .,'’ʻ@/()–-]+$/u.test(text))
    return "";
  if (text.replace(/\b(?:a\s*\/\s*[lp]|[sd]\s*\/\s*o)\b/gi, "").includes("/"))
    return "";
  const letters = text.match(/\p{L}/gu).length;
  return letters > 1 || /\p{Script=Han}/u.test(text) ? text : "";
}

export function cleanName(text) {
  if (typeof text !== "string" || text.length > CELL_LENGTH) return "";
  for (const part of cellText(text).split(/[|;\t]+/)) {
    const name = cleanCell(part);
    if (name) return name;
  }
  return "";
}

function columnLabel(index) {
  let letters = "";
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    letters = String.fromCharCode(65 + ((value - 1) % 26)) + letters;
  }
  return `Column ${letters}`;
}

export function analyseRows(rows) {
  const used = new Set();
  let header = -1;
  let headerRank = 0;
  let column = 0;
  let genericHeader = -1;

  rows.forEach((row, index) => {
    let metadata = 0;
    row.forEach((value, candidate) => {
      if (!cellText(value).trim()) return;
      used.add(candidate);
      if (index >= 60) return;
      const label = key(value);
      const score = nameHeader(label);
      if (score > headerRank) {
        header = index;
        headerRank = score;
        column = candidate;
      }
      if (metadataHeader.test(label)) metadata += 1;
    });
    if (metadata >= 2 && genericHeader < 0) genericHeader = index;
  });

  if (header < 0) {
    header = genericHeader;
    let best = -Infinity;
    const sample = rows.slice(header + 1, header + 101);
    for (const candidate of used) {
      let score = 0;
      let filled = 0;
      for (const row of sample) {
        const value = row[candidate];
        if (!cellText(value).trim()) continue;
        filled += 1;
        const cleaned = cleanName(value);
        score += cleaned
          ? 1 + Math.min(cleaned.split(" ").length, 3) / 3
          : -0.6;
      }
      if (!filled) continue;
      const adjusted = score / Math.sqrt(filled);
      if (adjusted > best) {
        best = adjusted;
        column = candidate;
      }
    }
  }

  const columns = [...used]
    .sort((a, b) => a - b)
    .map((index) => ({
      index,
      label:
        cellText(rows[header]?.[index])
          .trim()
          .replace(/\s+/g, " ")
          .slice(0, 72) || columnLabel(index),
    }));
  const first = rows.findIndex(
    (row, index) => index > header && cleanName(row[column]),
  );
  return { columns, column, start: first < 0 ? header + 1 : first };
}

export function extractNames(rows, column, start) {
  return rows
    .slice(Math.max(0, start))
    .map((row) => cleanName(row[column]))
    .filter(Boolean);
}
