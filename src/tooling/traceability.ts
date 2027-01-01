import { readFileSync } from "node:fs";
import { relative } from "node:path";

export type TestResult = { file: string; name: string; passed: boolean };

type Row = { id: string; verifiedBy: string; status: string };

/** Compares the matrix in SPEC.md with the tests that really ran, in both directions. */
export function findProblems(spec: string, tests: TestResult[]): string[] {
    const requirements = [...spec.matchAll(/^- \*\*(N?FR-\d+)/gm)].map(([, id = ""]) => id);
    const rows = readMatrix(spec);
    return [
        ...requirements.flatMap((id) => findRowProblems(id, rows)),
        ...rows.flatMap((row) =>
            requirements.includes(row.id)
                ? findStatusProblems(row, tests)
                : [`${row.id} is in the matrix but not in the spec`]
        ),
        ...tests.flatMap(({ name }) => findNameProblems(name, requirements)),
    ];
}

function readMatrix(spec: string): Row[] {
    const matrix = spec.split(/^## /m).find((section) => section.includes("Traceability matrix\n")) ?? "";
    return [...matrix.matchAll(/^\| (N?FR-\d+) \|(.*)\|(.*)\|$/gm)].map(([, id = "", verifiedBy = "", status = ""]) => ({
        id,
        verifiedBy: verifiedBy.trim(),
        status: status.trim(),
    }));
}

function findRowProblems(id: string, rows: Row[]): string[] {
    const count = rows.filter((row) => row.id === id).length;
    if (count === 0) return [`${id} has no row in the matrix`];
    return count > 1 ? [`${id} has more than one row in the matrix`] : [];
}

function findStatusProblems({ id, verifiedBy, status }: Row, tests: TestResult[]): string[] {
    switch (status) {
        case "planned":
            return [`${id} is still planned`];
        case "no test":
            return verifiedBy === "" ? [`${id} has no test and gives no reason`] : [];
        case "tested":
            return findMissingTests(id, verifiedBy, tests);
        default:
            return [`${id} has unknown status "${status}"`];
    }
}

/** `domain/expiry` in the matrix means src/domain/__tests__/expiry.test.ts. */
function findMissingTests(id: string, verifiedBy: string, tests: TestResult[]): string[] {
    const files = [...verifiedBy.matchAll(/`(\w+)\/(\w+)`/g)].map(
        ([, folder = "", name = ""]) => `src/${folder}/__tests__/${name}.test.ts`
    );
    if (files.length === 0) return [`${id} is tested but lists no test file`];
    return files
        .filter((file) => !tests.some((test) => test.file === file && test.passed && requirementIn(test.name) === id))
        .map((file) => `${id} has no passing test in ${file}`);
}

function findNameProblems(name: string, requirements: string[]): string[] {
    const id = requirementIn(name);
    if (!id) return [`No requirement in test "${name}"`];
    return requirements.includes(id) ? [] : [`Unknown requirement in test "${name}"`];
}

function requirementIn(testName: string): string | undefined {
    return /^\[(N?FR-\d+)\] /.exec(testName)?.[1];
}

type VitestReport = { testResults: { name: string; assertionResults: { title: string; status: string }[] }[] };

function readTestResults(path: string): TestResult[] {
    const report = JSON.parse(readFileSync(path, "utf8")) as VitestReport;
    return report.testResults.flatMap(({ name, assertionResults }) =>
        assertionResults.map(({ title, status }) => ({
            file: relative(process.cwd(), name),
            name: title,
            passed: status === "passed",
        }))
    );
}

if (import.meta.main) {
    const tests = readTestResults("test-results.json");
    const problems = findProblems(readFileSync("SPEC.md", "utf8"), tests);
    for (const problem of problems) console.error(`✗ ${problem}`);
    if (problems.length > 0) process.exit(1);
    console.log(`✓ Every requirement in SPEC.md matches the ${String(tests.length)} tests that ran.`);
}
