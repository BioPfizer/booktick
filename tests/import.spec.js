import { test, expect } from "@playwright/test";
import { utils, write } from "@e965/xlsx";

const click = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
const names = ["Amir Hassan", "Siti Aminah", "Emma Lee", "Tan Wei Ming"];
const header = ["Bil", "Nama Murid", "No Telefon"];
const rows = [header, ...names.map((name, i) => [i + 1, name, "0123456789"])];
const table =
  "<style>body{font-family:Arial;font-size:36px;padding:20px}td{padding:12px 45px;text-align:left}tr:first-child{font-weight:bold}</style><h3>Senarai Murid</h3><table>" +
  rows
    .map(
      (row) => "<tr>" + row.map((x) => "<td>" + x + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</table>";
async function checkNames(page, expected = names) {
  const entries = page.locator(".ri-rows input");
  await expect(entries).toHaveCount(expected.length, { timeout: 35000 });
  expect(
    await entries.evaluateAll((inputs) => inputs.map((i) => i.value)),
  ).toEqual(expected);
}
async function start(page) {
  await page.goto("./");
  await click(page, "Students");
  await page.locator(".ri-direct").click();
}
function workbook() {
  const book = utils.book_new();
  utils.book_append_sheet(
    book,
    utils.aoa_to_sheet([["Name"], ["Test Pupil"]]),
    "Example",
  );
  utils.book_append_sheet(book, utils.aoa_to_sheet(rows), "A");
  return {
    name: "class.xlsx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: write(book, {
      type: "buffer",
      bookType: "xlsx",
      compression: true,
    }),
  };
}
test.beforeEach(async ({ page }) => {
  const leaks = [];
  page.context().on("request", (req) => {
    if (!/^https?:/.test(req.url())) return;
    const url = new URL(req.url());
    if (
      req.method() !== "GET" ||
      url.origin !== new URL(test.info().project.use.baseURL).origin ||
      /Hassan|0123456789|class\.xlsx/.test(req.url())
    )
      leaks.push(req.url());
  });
  page.leaks = leaks;
});
test.afterEach(async ({ page }) => {
  expect(page.leaks).toEqual([]);
});

test("review Excel, save, print code-only labels and append without changing previous codes", async ({
  page,
}) => {
  await start(page);
  await page.locator(".ri-excel input").setInputFiles(workbook());
  await checkNames(page, ["Test Pupil"]);
  await page.locator(".ri-options select").first().selectOption({ label: "A" });
  await checkNames(page);
  await click(page, "First names only");
  await checkNames(page, ["Amir", "Siti", "Emma", "Tan"]);
  await click(page, "Undo");
  const first = page.locator(".ri-rows input").first();
  await first.fill("Emma Lee");
  await expect(page.getByText("Same name.", { exact: false })).toHaveCount(2);
  await first.fill("Amir H");
  await click(page, "Use 4 names");
  await page.locator("[name=name]").fill("Blue");
  for (const key of ["password", "confirm"])
    await page.locator("[name=" + key + "]").fill("Sample passphrase");
  await page.locator("[name=approved]").check();
  await click(page, "Save & make stickers");
  const total = page.locator(".sc-label-total");
  await expect(total).toContainText("4 labels");
  const preview = page.locator(".sc-label-code path");
  const firstQR = await preview.getAttribute("d");
  await page.locator(".sc-sticker-copies select").selectOption("7");
  await expect(total).toContainText("2 A4 sheets");
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  await expect(page.locator(".sc-sticker-page use")).toHaveCount(28);
  await expect(page.locator(".sc-print-sheet text")).toHaveText([
    "Pupil 01",
    "Pupil 02",
    "Pupil 03",
    "Pupil 04",
  ]);
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await page.reload();
  await page.locator("input[name=password]").fill("Sample passphrase");
  await click(page, "Unlock workspace");
  await click(page, "Students");
  await expect(page.locator(".list-item").first()).toContainText("Amir H");
  await page.locator(".ri-direct").click();
  await page.locator(".ri-excel input").setInputFiles(workbook());
  await checkNames(page, ["Test Pupil"]);
  await click(page, "Use 1 name");
  await page.locator("[name=approved]").check();
  await click(page, "Save & make stickers");
  await expect(total).toContainText("1 label");
  await expect(page.locator(".sc-label")).toContainText("Pupil 05");
  await page.locator(".sc-labels-overlay [aria-label=Close]").click();
  await click(page, "Print QR labels");
  await expect(preview).toHaveAttribute("d", firstQR);
  await expect(total).toContainText("5 labels");
});
test("camera capture input reads a photographed table and lets a teacher add another page", async ({
  page,
}) => {
  const fixture = await page.context().newPage();
  await fixture.setViewportSize({ width: 1150, height: 720 });
  await fixture.setContent(table);
  const photo = await fixture.screenshot();
  await fixture.close();
  await start(page);
  const camera = page.locator(".ri-camera input");
  await expect(camera).toHaveAttribute("capture", "environment");
  await camera.setInputFiles({
    name: "picture.png",
    mimeType: "image/png",
    buffer: photo,
  });
  await click(page, "Read names");
  await checkNames(page);
  await click(page, "Add page");
  await page.locator(".ri-excel input").setInputFiles(workbook());
  await checkNames(page, [...names, "Test Pupil"]);
  await click(page, "Back");
  await checkNames(page);
});
test("PDF with selectable text and a scanned second page", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "Printing the fixture requires Chromium",
  );
  const fixture = await page.context().newPage();
  await fixture.setViewportSize({ width: 1150, height: 720 });
  await fixture.setContent(table);
  const photo = await fixture.screenshot();
  await fixture.setContent(
    table.replaceAll("Amir Hassan", "Jasmine Chan") +
      '<img style="display:block;break-before:page;width:100%" src="data:image/png;base64,' +
      photo.toString("base64") +
      '">',
  );
  const pdf = await fixture.pdf({ width: "1150px", height: "790px" });
  await fixture.close();
  await start(page);
  await page
    .locator(".ri-pdf input")
    .setInputFiles({
      name: "pages.pdf",
      mimeType: "application/pdf",
      buffer: pdf,
    });
  await checkNames(page, ["Jasmine Chan", ...names.slice(1), ...names]);
});

test("import into an unnamed class keeps issued codes and checks the count", async ({
  page,
}) => {
  await page.goto("./");
  await page.locator(".class-picker").click();
  await page.locator("dialog").getByText("Set up my class").click();
  await page.locator("[name=name]").fill("Blue");
  await page.locator("[name=count]").fill("4");
  for (const key of ["password", "confirm"])
    await page.locator("[name=" + key + "]").fill("Sample passphrase");
  await page.locator("[name=approved]").check();
  await click(page, "Create class");
  await click(page, "Students");
  await click(page, "Print QR labels");
  const preview = page.locator(".sc-label-code path");
  const firstQR = await preview.getAttribute("d");
  await page.locator(".sc-labels-overlay [aria-label=Close]").click();
  await click(page, "Edit names");
  await click(page, "Import in code order");
  await page.locator(".ri-excel input").setInputFiles(workbook());
  await checkNames(page, ["Test Pupil"]);
  await expect(page.locator(".ri .primary")).toBeDisabled();
  await page.locator(".ri-options select").first().selectOption({ label: "A" });
  await checkNames(page);
  await click(page, "Use 4 names");
  await click(page, "Save & make stickers");
  await expect(preview).toHaveAttribute("d", firstQR);
  await expect(page.locator(".sc-label-total")).toContainText("4 labels");
  await page.locator(".sc-labels-overlay [aria-label=Close]").click();
  await expect(page.locator(".list-item").first()).toContainText("Amir Hassan");
});
