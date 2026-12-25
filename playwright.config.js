import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: process.env.APP_URL || "http://127.0.0.1:5187/",
    browserName: process.env.WEBKIT ? "webkit" : "chromium",
    channel: process.env.WEBKIT
      ? undefined
      : process.env.BROWSER_CHANNEL || undefined,
    viewport: { width: 402, height: 874 },
  },
  webServer: [
    {
      command:
        "npx --yes firebase-tools@16.0.1 emulators:start --only auth --project demo-nicedu --non-interactive",
      port: 9198,
      reuseExistingServer: true,
      timeout: 180000,
    },
    ...(process.env.APP_URL
      ? []
      : [
          {
            command:
              "npm run build && npm run preview -- --host 127.0.0.1 --port 5187 --strictPort",
            url: "http://127.0.0.1:5187/",
            timeout: 60000,
          },
        ]),
  ],
  timeout: 60000,
});
