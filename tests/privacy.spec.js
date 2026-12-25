import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const click = (p, name) => p.getByRole("button", { name, exact: true }).click();
const password = "Class passphrase";
async function setup(p) {
  await p.goto("./");
  await p.locator(".class-picker").click();
  await p.locator("dialog").getByText("Set up my class").click();
  await expect(p.locator("textarea")).toHaveCount(0);
  await p.locator("[name=name]").fill("Class 5");
  await p.locator("[name=count]").fill("2");
  await p.locator("[name=password]").fill(password);
  await p.locator("[name=confirm]").fill(password);
  await p.locator("[name=approved]").check();
  await click(p, "Create class");
  await click(p, "New homework");
  await p.locator("[name=category]").selectOption("Essay 1");
  await p.locator("[name=due]").fill("2025-01-10");
  await click(p, "Create homework");
  await click(p, "Home");
}
async function reopen(p) {
  const next = await p.context().newPage();
  await next.goto(p.url());
  await p.close();
  await next.locator("input[name=password]").fill(password);
  await click(next, "Unlock workspace");
  return next;
}
test("QR-only class, work photos, withdrawal and history survive reopening", async ({
  page,
}) => {
  let p = page;
  await setup(p);
  await expect(p.locator(".follow-row")).toHaveCount(2);
  await p.locator(".follow-row").first().click();
  await click(p, "Add note");
  await expect(p.getByRole("button", { name: "Take photo" })).toBeDisabled();
  await p.locator(".nt-field textarea").fill("Finish question 2");
  await p.locator(".nt-dialog input[type=checkbox]").check();
  await expect(p.getByRole("button", { name: "Take photo" })).toBeEnabled();
  await p.locator("input[capture=environment]").setInputFiles({
    name: "work.png",
    mimeType: "image/png",
    buffer: await readFile("public/apple-touch-icon.png"),
  });
  await expect(p.locator(".nt-preview img")).toBeVisible();
  await click(p, "Save note");
  await click(p, "Close review");
  await expect(p.locator(".follow-row")).toHaveCount(2);
  await click(p, "Students");
  await p.locator(".list-item").nth(1).click();
  await p.locator(".history").click();
  await p.locator(".rv-choice.rv-submitted").click();
  await click(p, "Confirm 1 chop given");
  await click(p, "Close review");
  await click(p, "Teacher workspace");
  await click(p, "Lock workspace");
  p = await reopen(p);
  await expect(p.locator(".follow-row")).toHaveCount(1);
  await p.locator(".switch button").last().click();
  await p.locator(".follow-row").click();
  await expect(p.locator(".nt-preview img")).toBeVisible();
  await expect(p.locator("textarea")).toHaveValue("Finish question 2");
  await click(p, "Close note");
  await click(p, "Students");
  await p.locator(".list-item").first().click();
  await click(p, "Permissions");
  await click(p, "Withdraw photo permission");
  await click(p, "Confirm deletion");
  await click(p, "Teacher workspace");
  await click(p, "Lock workspace");
  p = await reopen(p);
  await p.locator(".switch button").last().click();
  await p.locator(".follow-row").click();
  await expect(p.locator(".nt-preview img")).toHaveCount(0);
  await expect(p.locator("textarea")).toHaveValue("Finish question 2");
  await expect(p.getByRole("button", { name: "Take photo" })).toBeDisabled();
  await click(p, "Close note");
  await click(p, "Progress");
  await expect(p.locator(".student-row").first()).toContainText("0 / 1");
  await expect(p.locator(".student-row").last()).toContainText("1 / 1");
});
test("iPad overdue ordering, per-pupil drill down and subject categories", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 834, height: 1194 });
  await p.goto("./");
  await expect(p.locator(".follow-row").first()).toContainText("7 days");
  await p.locator(".follow-row").first().click();
  await expect(p.locator("dialog .list-item")).toHaveCount(2);
  await p.locator("dialog .list-item").first().click();
  await p.locator(".rv-choice.rv-correct").click();
  await click(p, "Confirm 2 chops given");
  await click(p, "Close review");
  await expect(
    p.locator(".follow-row").filter({ hasText: "Caleb W." }),
  ).toContainText("3 days");
  await p.locator(".switch button").nth(1).click();
  await expect(p.locator(".follow-row")).toHaveCount(6);
  await click(p, "Homework");
  await p.getByLabel("Subject filter").selectOption("English");
  await expect(p.locator(".hw-list .list-item")).toHaveCount(2);
  await p.getByLabel("Category filter").selectOption("Essay 2");
  await expect(p.locator(".hw-list .list-item")).toHaveCount(1);
  await p.setViewportSize({ width: 1194, height: 834 });
  await p.locator(".hw-list .list-item").click();
  await expect(p.locator(".student-row")).toHaveCount(24);
});

test("optional nicknames persist after lock, stay off QR labels and can be removed", async ({
  page,
}) => {
  let p = page;
  await setup(p);
  await click(p, "Students");
  await click(p, "Print QR labels");
  const qr = await p.locator(".sc-label-code path").first().getAttribute("d");
  await p.keyboard.press("Escape");
  await click(p, "Edit names");
  await p.locator(".alias-fields input").first().fill("Amin R.");
  await click(p, "Save names");
  await click(p, "Teacher workspace");
  await click(p, "Lock workspace");
  p = await reopen(p);
  await expect(p.locator(".follow-row").first()).toContainText("Amin R.");
  await click(p, "Students");
  await click(p, "Print QR labels");
  await expect(p.locator(".sc-label").first()).toHaveText("Pupil 01");
  await expect(p.locator(".sc-label-code path").first()).toHaveAttribute(
    "d",
    qr,
  );
  await p.keyboard.press("Escape");
  await click(p, "Edit names");
  await p.locator(".alias-fields input").first().fill("");
  await click(p, "Save names");
  await click(p, "Home");
  await expect(p.locator(".follow-row").first()).toContainText("Pupil 01");
});
