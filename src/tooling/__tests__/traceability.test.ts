import { describe, expect, it } from "vitest";
import { findProblems, type TestResult } from "../traceability.js";

const FILE = "src/domain/__tests__/expiry.test.ts";

function specWith(rows: string[], requirements = ["FR-1"]) {
    return [
        ...requirements.map((id) => `- **${id}** WHEN something happens THE SYSTEM SHALL react.`),
        "## 6. Traceability matrix",
        "| Requirement | Verified by | Status |",
        "|---|---|---|",
        ...rows,
        "## 7. Change log",
        "| 2027-01-01 | FR-9 | A row here is not part of the matrix | tested |",
    ].join("\n");
}

function test(name: string, overrides: Partial<TestResult> = {}): TestResult {
    return { file: FILE, name, passed: true, ...overrides };
}

const goodSpec = specWith(["| FR-1 | `domain/expiry` | tested |"]);
const goodTest = test("[FR-1] works");

describe("traceability check", () => {
    it("[NFR-9] finds no problem when spec and tests agree", () => {
        expect(findProblems(goodSpec, [goodTest])).toEqual([]);
    });

    it("[NFR-9] accepts `no test` with a reason", () => {
        const spec = specWith(["| NFR-6 | Measured by hand | no test |"], ["NFR-6 Speed."]).replace("NFR-6 Speed.", "NFR-6");

        expect(findProblems(spec, [])).toEqual([]);
    });

    it.each([
        ["a planned requirement", specWith(["| FR-1 | `domain/expiry` | planned |"]), [goodTest], "FR-1 is still planned"],
        ["a requirement without a row", specWith([]), [goodTest], "FR-1 has no row in the matrix"],
        [
            "a row for an unknown requirement",
            specWith(["| FR-1 | `domain/expiry` | tested |", "| FR-2 | `domain/expiry` | tested |"]),
            [goodTest, test("[FR-2] works")],
            "FR-2 is in the matrix but not in the spec",
        ],
        [
            "two rows for one requirement",
            specWith(["| FR-1 | `domain/expiry` | tested |", "| FR-1 | `domain/expiry` | tested |"]),
            [goodTest],
            "FR-1 has more than one row in the matrix",
        ],
        ["an unknown status", specWith(["| FR-1 | `domain/expiry` | done |"]), [goodTest], 'FR-1 has unknown status "done"'],
        ["`no test` without a reason", specWith(["| FR-1 |  | no test |"]), [goodTest], "FR-1 has no test and gives no reason"],
        ["`tested` without a file", specWith(["| FR-1 | trust me | tested |"]), [goodTest], "FR-1 is tested but lists no test file"],
        ["a file that did not run", goodSpec, [test("[FR-1] works", { file: "other.test.ts" })], `FR-1 has no passing test in ${FILE}`],
        ["a file without a test for it", goodSpec, [], `FR-1 has no passing test in ${FILE}`],
        ["a skipped test", goodSpec, [test("[FR-1] works", { passed: false })], `FR-1 has no passing test in ${FILE}`],
        ["a test for an unknown requirement", goodSpec, [goodTest, test("[FR-99] works")], 'Unknown requirement in test "[FR-99] works"'],
        ["a test that names no requirement", goodSpec, [goodTest, test("works")], 'No requirement in test "works"'],
    ])("[NFR-9] reports %s", (_name, spec, tests, problem) => {
        expect(findProblems(spec, tests)).toEqual([problem]);
    });
});
