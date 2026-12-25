import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const click = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
const fill = (page, name, v) => page.locator('[name="' + name + '"]').fill(v);
const password = "teacher-example-password";
async function task(p, name) {
  await click(p, "Home");
  await click(p, "New homework");
  await fill(p, "title", name);
  await p.locator("select[name=subject]").selectOption("English");
  await p
    .locator("select[name=category]")
    .selectOption(name === "Numbers" ? "Essay 1" : "Essay 2");
  await fill(p, "due", "2021-05-02");
  await click(p, "Create homework");
  await expect(p.locator("h1")).toHaveText(name);
}
test("QR label to review, late work, rescan, different homework, backup and restore", async ({
  page: p,
  browser,
}) => {
  await p.goto("./");
  await p.locator(".class-picker").click();
  await p.locator("dialog").getByText("Set up my class").click();
  await fill(p, "name", "Class 5B");
  await fill(p, "count", "2");
  await p.locator("input[name=approved]").check();
  await fill(p, "password", password);
  await fill(p, "confirm", password);
  await click(p, "Create class");
  await click(p, "QR labels");
  const buffer = await p.locator(".sc-label-code").first().screenshot();
  await p.keyboard.press("Escape");
  await task(p, "Numbers");
  const scan = async () => {
    await click(p, "Scan homework");
    await p
      .locator("input[type=file]")
      .setInputFiles({ name: "label.png", mimeType: "image/png", buffer });
    await expect(p.locator(".rv-swiper")).toContainText("Pupil 01");
    await expect(p.locator(".rv-dialog")).toBeFocused();
  };
  await scan();
  await expect(p.locator(".rv-late")).toHaveAttribute("aria-pressed", "true");
  await p.keyboard.press("ArrowLeft");
  await click(p, "Confirm 1 chop given");
  await click(p, "Close review");
  await scan();
  const box = await p.locator(".rv-swiper").boundingBox();
  await p.mouse.move(box.x + 65, box.y + 65);
  await p.mouse.down();
  await p.mouse.move(box.x + 180, box.y + 65, { steps: 5 });
  await p.mouse.up();
  await expect(p.locator(".rv-result")).toContainText("Give 1 chop");
  await click(p, "Confirm 1 chop given");
  await click(p, "Close review");
  await scan();
  await p.keyboard.press("ArrowRight");
  await expect(p.locator(".rv-result")).toContainText("already confirmed");
  await click(p, "Close review");
  await expect(p.locator(".stat3 strong")).toHaveText("2");
  await expect(p.locator(".stat2 strong")).toHaveText("1");
  await task(p, "Decimals");
  await expect(p.locator(".stat3 strong")).toHaveText("0");
  await scan();
  await p.keyboard.press("ArrowUp");
  await click(p, "Undo");
  await click(p, "Close review");
  await expect(p.locator(".stat1 strong")).toHaveText("2");
  await p.reload();
  await expect(p.locator(".lock-screen")).toBeVisible();
  await fill(p, "password", password);
  await click(p, "Unlock workspace");
  await click(p, "Progress");
  await expect(p.locator(".student-row").first()).toContainText("1 / 2");
  await click(p, "Teacher workspace");
  const dl = p.waitForEvent("download");
  await click(p, "Save encrypted backup");
  const file = await (await dl).path();
  const txt = await readFile(file, "utf8");
  expect(txt).not.toContain("Pupil 01");
  const restored = await browser.newPage();
  await restored.goto(p.url());
  await click(restored, "Teacher workspace");
  await click(restored, "Restore backup");
  await restored.locator("input[type=file]").setInputFiles({
    name: "saved.json",
    mimeType: "application/json",
    buffer: Buffer.from(txt),
  });
  await fill(restored, "password", password);
  await click(restored, "Restore workspace");
  await expect(restored.locator(".class-picker")).toHaveText("Class 5B");
  await expect(restored.locator(".follow-row")).toHaveCount(2);
  await restored.close();
});
test("sample class filters and scanner fallback", async ({ page: p }) => {
  await p.goto("./");
  await expect(p.locator(".follow-row")).toHaveCount(9);
  await click(p, "Homework");
  await p.getByText("Fractions & Decimals").click();
  await p.locator(".stat1").click();
  await expect(p.locator(".student-row")).toHaveCount(6);
  await click(p, "Scan homework");
  await p.getByPlaceholder("Find pupil code").fill("03");
  await p.locator(".sc-student").click();
  await p.keyboard.press("ArrowRight");
  await click(p, "Confirm 2 chops given");
  await click(p, "Close review");
  await expect(p.locator(".student-row")).toHaveCount(5);
  await p.reload();
  await click(p, "Homework");
  await p.getByText("Fractions & Decimals").click();
  await expect(p.locator(".stat1 strong")).toHaveText("5");
  for (const width of [320, 375, 420, 701, 910, 1440]) {
    await p.setViewportSize({ width, height: 820 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
  }
});
