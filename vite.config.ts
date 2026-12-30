import solid from "vite-plugin-solid";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Relative addresses, so the same build works on GitHub Pages and on a test server.
  base: "./",
  plugins: [solid()],
  build: { target: "safari16" },
  test: { environment: "jsdom", include: ["test/**/*.test.{ts,tsx}"], setupFiles: ["test/setup.ts"] },
});
