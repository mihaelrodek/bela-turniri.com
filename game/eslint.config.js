import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

// Node-side twin of frontend/eslint.config.js: the same recommended sets,
// without the React plugins. Tests are linted too.
export default defineConfig([
    globalIgnores(["**/dist", "**/node_modules", "**/coverage"]),
    {
        files: ["**/*.ts"],
        extends: [js.configs.recommended, tseslint.configs.recommended],
        languageOptions: {
            ecmaVersion: 2022,
            globals: globals.node,
        },
        rules: {
            // A leading underscore marks a parameter or binding that is kept
            // on purpose (interface shape, destructuring a field away).
            "@typescript-eslint/no-unused-vars": ["error", {
                argsIgnorePattern: "^_",
                varsIgnorePattern: "^_",
                caughtErrorsIgnorePattern: "^_",
                destructuredArrayIgnorePattern: "^_",
            }],
            // Off on purpose: the server's `let x = fallback; try { x = … }
            // catch { x = fallback }` blocks state the fallback twice so the
            // value is obvious on both paths. The rule flags every one of
            // them, and rewriting them would only change style.
            "no-useless-assignment": "off",
        },
    },
])
