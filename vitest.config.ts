import { defineConfig } from "vitest/config";

// Config separada de vite.config.ts para no cargar el plugin PWA ni Tailwind en los tests.
export default defineConfig({
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "jsdom",
    passWithNoTests: true,
  },
});
