import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:5360";
export default defineConfig({
  testDir: "tests",
  use: { baseURL, browserName: "chromium" },
  webServer: {
    command:
      "npm exec -- vite preview --host 127.0.0.1 --port 5360 --strictPort",
    url: baseURL,
    reuseExistingServer: false,
  },
});
