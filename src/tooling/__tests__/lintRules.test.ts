import { ESLint } from "eslint";
import tseslint from "typescript-eslint";
import { describe, expect, it } from "vitest";

// The snippets are not real files, so rules that need type information are off here. CI runs them on real code.
const eslint = new ESLint({ overrideConfig: [{ ...tseslint.configs.disableTypeChecked, files: ["**/*.ts"] }] });

async function brokenRules(filePath: string, code: string) {
    const [result] = await eslint.lintText(code, { filePath });
    return result?.messages.map((message) => message.ruleId);
}

/** A function has complexity 1, plus 1 for each `if`. */
function functionWithComplexity(complexity: number) {
    const branches = Array.from({ length: complexity - 1 }, (_, i) => `if (n === ${String(i)}) return ${String(i)};`);
    return `export function f(n: number) { ${branches.join(" ")} return -1; }`;
}

describe("lint rules", () => {
    it("[NFR-9] rejects any", async () => {
        expect(await brokenRules("src/http/x.ts", "export const x: any = 1;")).toEqual([
            "@typescript-eslint/no-explicit-any",
        ]);
    });

    it("[NFR-9] allows complexity 10 and rejects 11", async () => {
        expect(await brokenRules("src/http/x.ts", functionWithComplexity(10))).toEqual([]);
        expect(await brokenRules("src/http/x.ts", functionWithComplexity(11))).toEqual(["complexity"]);
    });

    it("[FR-6] rejects Math.random, which is predictable", async () => {
        expect(await brokenRules("src/domain/x.ts", "export const x = Math.random();")).toEqual([
            "no-restricted-properties",
        ]);
    });

    it.each([
        "../http/app.js",
        "../storage/inMemoryLinkStore.js",
        "../logging/logger.js",
        "../main.js",
        "hono",
        "@hono/node-server",
    ])(
        "[NFR-8] stops business logic from importing %s",
        async (path) => {
            const code = `import * as x from "${path}"; export const y = x;`;

            expect(await brokenRules("src/domain/x.ts", code)).toEqual(["no-restricted-imports"]);
            expect(await brokenRules("src/http/x.ts", code)).toEqual([]);
        }
    );

    it("[NFR-8] stops business logic from importing code dynamically", async () => {
        const code = 'export const x = import("../storage/inMemoryLinkStore.js");';

        expect(await brokenRules("src/domain/x.ts", code)).toEqual(["no-restricted-syntax"]);
    });
});
