import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import {
  account,
  authRequest,
  click,
  emulate,
  login,
  openApp,
  password,
} from "./teacher.js";
import {
  newClass,
  credentials,
  encode64,
  encoder,
  vault,
} from "../src/data.js";

async function createClass(p, name) {
  await p.locator(".class-picker").click();
  await p.locator("dialog").getByText("Set up my class").click();
  await p.locator("[name=name]").fill(name);
  await p.locator("[name=count]").fill("2");
  await p.locator("[name=approved]").check();
  await click(p, "Create class");
  await expect(p.locator(".class-picker")).toHaveText(name);
}
async function signOut(p) {
  await click(p, "Teacher workspace");
  await click(p, "Switch account");
  await expect(p.getByLabel("Email", { exact: true })).toHaveValue("");
}
test("shared iPad isolates two teachers with identical passwords including backups, tabs and inactivity", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 834, height: 1194 });
  await openApp(p);
  await createClass(p, "Orchids");
  const alice = p.context().teacher,
    bob = await account();
  await click(p, "Teacher workspace");
  const downloading = p.waitForEvent("download");
  await click(p, "Save encrypted backup");
  const backup = await readFile(await (await downloading).path());
  expect(backup.toString()).not.toContain("Orchids");
  await click(p, "Switch account");
  await login(p, bob);
  await expect(p.locator(".class-picker")).toContainText("Demo");
  await expect(p.locator("body")).not.toContainText("Orchids");
  await click(p, "Teacher workspace");
  await click(p, "Restore backup");
  await p
    .locator("input[type=file]")
    .setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: backup,
    });
  await p.locator("[name=password]").fill(password);
  await click(p, "Restore workspace");
  await expect(p.getByRole("alert")).toBeVisible();
  await p.keyboard.press("Escape");
  await createClass(p, "Tulips");
  await signOut(p);
  await login(p, alice);
  await expect(p.locator(".class-picker")).toHaveText("Orchids");
  const second = await p.context().newPage();
  await second.clock.install();
  await openApp(second, bob);
  await expect(second.locator(".class-picker")).toHaveText("Tulips");
  await expect(
    p.getByRole("heading", { name: "Teacher sign in" }),
  ).toBeVisible();
  await expect(p.locator("body")).not.toContainText("Orchids");
  const browserData = await second.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage]),
  );
  for (const id of [
    "Tulips",
    "Orchids",
    alice.email,
    bob.email,
    password,
    "refreshToken",
  ])
    expect(browserData).not.toContain(id);
  await second.clock.fastForward(310000);
  await expect(
    second.getByRole("heading", { name: "Teacher sign in" }),
  ).toBeVisible();
});
test("old local classes require original password, can only be linked once and survive an account password change", async ({
  page: p,
}) => {
  const old = "local-only-password";
  const auth = await credentials(old);
  const cls = newClass("Old class", 3);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    auth.key,
    encoder.encode(JSON.stringify({ active: cls.id, classes: [cls] })),
  );
  const stored = JSON.stringify({
    iv: encode64(iv),
    cipher: encode64(cipher),
    salt: auth.salt,
  });
  await emulate(p);
  await p.goto("./");
  await p.evaluate(([k, v]) => localStorage.setItem(k, v), [vault, stored]);
  await login(p);
  await click(p, "Link saved classes");
  await p.locator("[name=password]").fill("wrong");
  await click(p, "Link my classes");
  await expect(p.getByRole("alert")).toBeVisible();
  await p.locator("[name=password]").fill(old);
  await click(p, "Link my classes");
  await expect(p.locator(".class-picker")).toHaveText("Old class");
  expect(await p.evaluate((k) => localStorage.getItem(k), vault)).toBeNull();
  await signOut(p);
  await login(p, await account());
  await expect(p.locator(".class-picker")).toContainText("Demo");
  await expect(p.getByText("Link saved classes")).toHaveCount(0);
  await signOut(p);
  const user = p.context().teacher;
  const changed = { ...user, password: "new-auth-passphrase" };
  await authRequest("update", {
    localId: user.localId,
    password: changed.password,
  });
  await login(p, changed);
  await p.getByLabel("Previous password").fill(password);
  await click(p, "Unlock classes");
  await expect(p.locator(".class-picker")).toHaveText("Old class");
  await signOut(p);
  await login(p, changed);
  await expect(p.locator(".class-picker")).toHaveText("Old class");
});
test("new teachers verify email before seeing classes, reset flow requests an email", async ({
  page: p,
}) => {
  await emulate(p);
  await p.goto("./");
  const email = randomUUID() + "@example.test";
  await click(p, "Create account");
  await p.getByLabel("Email", { exact: true }).fill(email);
  await p.locator("[name=password]").fill(password);
  await click(p, "Create account");
  await expect(p.getByText("Check your email")).toBeVisible();
  await expect(p.locator(".class-picker")).toHaveCount(0);
  const codes = async () =>
    (
      await fetch(
        "http://127.0.0.1:9198/emulator/v1/projects/demo-nicedu/oobCodes",
      ).then((r) => r.json())
    ).oobCodes.filter((row) => row.email === email);
  const [{ oobCode }] = await codes();
  await authRequest("update", { oobCode });
  await click(p, "Back to sign in");
  await login(p, { email, password });
  await expect(p.locator(".class-picker")).toBeVisible();
  await signOut(p);
  await click(p, "Forgot password?");
  await p.getByLabel("Email", { exact: true }).fill(email);
  await click(p, "Send reset link");
  await expect(p.getByText("Check your email")).toBeVisible();
  expect(
    (await codes()).some((c) => c.requestType === "PASSWORD_RESET"),
  ).toBeTruthy();
});
