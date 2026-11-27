import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.js", "backoffice/src/**/*.test.js", "scripts/**/*.test.js"],
  },
});
