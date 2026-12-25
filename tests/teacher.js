import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

const emulator = "http://127.0.0.1:9198";
export const password = "teacher-example-password";
export const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).click();

export async function authRequest(action, body) {
  const res = await fetch(
    emulator +
      "/identitytoolkit.googleapis.com/v1/accounts:" +
      action +
      "?key=demo",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(body.oobCode ? {} : { Authorization: "Bearer owner" }),
      },
      body: JSON.stringify(body),
    },
  );
  if (!res.ok)
    throw Error("Auth emulator error " + (await res.json()).error.message);
  return res.json();
}
export async function account() {
  const email = randomUUID() + "@example.test";
  const { localId } = await authRequest("signUp", { email, password });
  await authRequest("update", { localId, emailVerified: true });
  return { email, localId, password };
}

// Drive the production SDK through the real Auth emulator, never a live account.
export async function emulate(p) {
  const context = p.context();
  if (context.teacher) return;
  await context.route(
    /^https:\/\/(identitytoolkit|securetoken)\.googleapis\.com\//,
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const response = await route.fetch({
        url: emulator + "/" + url.host + url.pathname + "?key=demo",
      });
      await route.fulfill({
        response,
        headers: { ...response.headers(), "access-control-allow-origin": "*" },
      });
    },
  );
  context.teacher = await account();
}
export async function login(p, teacher = p.context().teacher) {
  await p.getByLabel("Email", { exact: true }).fill(teacher.email);
  await p.locator("input[name=password]").fill(teacher.password);
  await click(p, "Sign in");
}
export async function openApp(p, teacher) {
  await emulate(p);
  await p.goto("./");
  await login(p, teacher);
  await expect(p.locator(".class-picker")).toBeVisible({ timeout: 12000 });
}
