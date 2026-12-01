import { defineConfig, mergeConfig } from "vitest/config"
import viteConfig from "./vite.config.ts"

/* Unit and component tests (2026-11-11). Reuses vite.config.ts whole — the
   `@bela/*` aliases into ../game and the React plugin — so a test resolves
   imports exactly as the app does; the build-only plugins (precache manifest,
   font preload, games shell) are `apply: "build"` and stay inert here.

   Tests sit next to their module as `*.test.ts(x)` and import `describe`/`it`/
   `expect`/`vi` from "vitest" explicitly: no globals, so nothing test-only
   leaks into the app's types. Default environment is `node`; a file that
   needs the DOM opts in with a `// @vitest-environment jsdom` docblock.
   Type-checked by tsconfig.test.json, never by the app build. */
export default mergeConfig(
    viteConfig,
    defineConfig({
        test: {
            include: ["src/**/*.test.{ts,tsx}"],
            environment: "node",
            restoreMocks: true,
        },
    }),
)
