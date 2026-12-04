import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Tests unitarios y de componentes. Los E2E (Playwright) viven en tests/e2e.
export default defineConfig({
  plugins: [react()],
  resolve: {
    // Vite 8 resuelve los alias de tsconfig.json (@/*) de forma nativa.
    tsconfigPaths: true,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./vitest.setup.ts"],
  },
});
