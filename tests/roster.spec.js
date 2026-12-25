import { test, expect } from "@playwright/test";
import { utils, write } from "@e965/xlsx";
import {
  analyseRows,
  cleanName,
  extractNames,
  readWorkbook,
} from "../src/roster.js";

function workbookFile(sheets, extension = "xlsx") {
  const book = utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) {
    utils.book_append_sheet(book, utils.aoa_to_sheet(rows), name);
  }
  const bookType = extension === "xlsx" ? "xlsx" : "biff8";
  const bytes = write(book, { bookType, type: "array", compression: true });
  return new File([bytes], `roster.${extension}`);
}

for (const extension of ["xlsx", "xls"]) {
  test(`reads local ${extension} tabs and recommends roster columns`, async () => {
    const file = workbookFile(
      {
        Anggerik: [
          ["NAMA MURID\nTAHUN 4"],
          ["Sekolah Kebangsaan Contoh"],
          ["Bil.", "Nama\nMurid", "No. K/P"],
          [],
          [1, "Nur Aina binti Zaki", "120101-14-4321"],
          [2, "Ravi A/L Maniam", "121202-13-5632"],
          [3, "Nur Aina binti Zaki", "121104-14-9003"],
        ],
        Dahlia: [["王小芳"], ["João da Costa"]],
      },
      extension,
    );

    const [anggerik, dahlia] = await readWorkbook(file);
    expect(anggerik.name).toBe("Anggerik");
    expect(dahlia.name).toBe("Dahlia");
    const { columns, column, start } = analyseRows(anggerik.rows);
    expect(columns).toEqual([
      { index: 0, label: "Bil." },
      { index: 1, label: "Nama Murid" },
      { index: 2, label: "No. K/P" },
    ]);
    expect({ column, start }).toEqual({ column: 1, start: 4 });
    expect(extractNames(anggerik.rows, column, start)).toEqual([
      "Nur Aina binti Zaki",
      "Ravi A/L Maniam",
      "Nur Aina binti Zaki",
    ]);
    expect(analyseRows(dahlia.rows)).toEqual({
      columns: [{ index: 0, label: "Column A" }],
      column: 0,
      start: 0,
    });
  });
}

test("recognizes English and Malay headers and infers unlabelled name columns", () => {
  const english = [
    ["Class roster"],
    ["Guardian Name", "Pupil’s full name", "Date of birth"],
    ["Irene Tan", "Jeanette Tan", "2010-02-05"],
  ];
  const noHeader = [
    ["Senarai nama kelas"],
    ["01", "Aidan Lim", "121212120123"],
    ["02", "Smith, Jo", "121213120124"],
  ];
  expect(analyseRows(english)).toMatchObject({ column: 1, start: 2 });
  expect(analyseRows(noHeader)).toMatchObject({ column: 1, start: 1 });
  expect(extractNames(noHeader, 1, 1)).toEqual(["Aidan Lim", "Smith, Jo"]);
});

test("cleans privacy fields and non-name OCR rows while preserving names and duplicates", () => {
  const rows = [
    "Bil Nama Murid Nombor Kad Pengenalan",
    "1. Nur Aina binti Ahmad 080101-01-5211 +60 12-321 5678 aina@example.test",
    "(4) Wŏng Yik Lan 30 Januari 2021",
    "5|Ravi a/l Siva|60123456789",
    "Siti Nur, 12 Jalan Anggerik",
    "Ali Osman 110101-12-1111 7 Jalan Contoh",
    "Ain Binti Amir (081011-14-0123)",
    "12 Taman Anggerik, 40400 Shah Alam",
    "123 Main Street",
    "SMK Sri Bunga Raya",
    "Tarikh Lahir: 01/01/2013",
    "kelas 4 Bunga Raya",
    "王",
    "6. Nur Aina binti Ahmad",
  ].map((row) => [row]);
  expect(extractNames(rows, 0, 0)).toEqual([
    "Nur Aina binti Ahmad",
    "Wŏng Yik Lan",
    "Ravi a/l Siva",
    "Siti Nur",
    "Ali Osman",
    "Ain Binti Amir",
    "王",
    "Nur Aina binti Ahmad",
  ]);
  expect(cleanName("Aisha binti Nur\nRahman")).toBe("Aisha binti Nur Rahman");
  expect(cleanName("Samantha D’Souza")).toBe("Samantha D’Souza");
  expect(cleanName("Rahul s/o Kumar")).toBe("Rahul s/o Kumar");
});

test("rejects oversized and invalid workbook files before returning rows", async () => {
  const tooManyRows = workbookFile({
    Class: Array.from({ length: 2501 }, () => ["Pupil Name"]),
  });
  const tooManyColumns = workbookFile({
    Class: [Array.from({ length: 81 }, () => "Column data")],
  });
  const tooManySheets = workbookFile(
    Object.fromEntries(
      Array.from({ length: 25 }, (_, i) => [`Class ${i}`, [["Name"]]]),
    ),
  );
  await expect(readWorkbook(tooManyRows)).rejects.toThrow(
    /workbook is too large/i,
  );
  await expect(readWorkbook(tooManyColumns)).rejects.toThrow(
    /workbook is too large/i,
  );
  await expect(readWorkbook(tooManySheets)).rejects.toThrow(
    /workbook is too large/i,
  );
  await expect(
    readWorkbook({ name: "large.xlsx", size: 13 * 1024 * 1024 }),
  ).rejects.toThrow(/workbook is too large/i);
  await expect(
    readWorkbook(new File(["example text"], "broken.xlsx")),
  ).rejects.toThrow(/couldn’t read this workbook/i);
});
