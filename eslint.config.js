import eslint from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";

export default defineConfig(
    { ignores: ["dist/", "coverage/", "evidence/"] },
    eslint.configs.recommended,
    {
        files: ["**/*.ts"],
        extends: [tseslint.configs.strictTypeChecked],
        languageOptions: { parserOptions: { projectService: true } },
    },
    {
        rules: {
            complexity: ["error", 10],
            "no-restricted-properties": [
                "error",
                { object: "Math", property: "random", message: "Predictable. Use node:crypto instead (FR-6)." },
            ],
        },
    },
    {
        // NFR-8: business logic knows only its own interfaces, never who implements or calls them.
        files: ["src/domain/**/*.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            group: ["**/http/**", "**/storage/**", "**/logging/**", "**/main.js", "hono", "hono/**", "@hono/**"],
                            message: "Business logic must not import HTTP, storage or logging code (NFR-8).",
                        },
                    ],
                },
            ],
            "no-restricted-syntax": [
                "error",
                { selector: "ImportExpression", message: "Business logic must not load modules dynamically (NFR-8)." },
            ],
        },
    },
    {
        // Tests plug storage into business logic on purpose.
        files: ["src/domain/__tests__/**/*.ts"],
        rules: { "no-restricted-imports": "off" },
    }
);
