import autocannon from "autocannon";
import { spawn } from "node:child_process";
import { cpus, totalmem } from "node:os";

const PORT = "3999";
const ADDRESS = `http://127.0.0.1:${PORT}`;
const STORED_LINKS = 100_000;
const OPENED_LINKS = 1_000;
const REDIRECTS_PER_SECOND = 500;
const RUN_SECONDS = 60;
const WARM_UP_SECONDS = 10;
const MAX_P99_MS = 10;

// The built app runs in its own process, as in production. Its log lines are written but not kept.
const app = spawn(process.execPath, ["dist/main.js"], {
    env: { ...process.env, PORT, NODE_ENV: "production" },
    stdio: ["ignore", "ignore", "inherit"],
});
try {
    await waitUntilReady();
    console.log(`${cpus()[0]?.model ?? "Unknown CPU"}, ${gigabytes(totalmem())} GB memory, Node ${process.version}`);

    console.log(`Creating ${String(STORED_LINKS)} links...`);
    const codes = await createLinks();
    // Evenly spaced, so the opened links are spread across everything stored.
    const opened = codes.filter((_, i) => i % (STORED_LINKS / OPENED_LINKS) === 0);

    await redirect(opened, WARM_UP_SECONDS);
    for (const run of [1, 2, 3]) {
        report(`Run ${String(run)}, ${String(OPENED_LINKS)} links`, await redirect(opened, RUN_SECONDS));
    }

    const [popular = ""] = await createBatch(1);
    const result = await redirect([popular], RUN_SECONDS);
    report("One popular link", result);
    await checkClickCount(popular, result["3xx"]);
} finally {
    app.kill();
}

async function waitUntilReady() {
    for (let attempt = 0; attempt < 50; attempt++) {
        if (app.exitCode !== null) throw new Error("The app stopped. Is the port in use?");
        if (await fetch(ADDRESS).then(() => true, () => false)) return;
        await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error("The app did not start");
}

async function createLinks(): Promise<string[]> {
    const batchSize = 50;
    const codes: string[] = [];
    while (codes.length < STORED_LINKS) codes.push(...(await createBatch(batchSize)));
    return codes;
}

function createBatch(size: number): Promise<string[]> {
    return Promise.all(
        Array.from({ length: size }, async (_, i) => {
            const body = JSON.stringify({ long_url: `https://example.com/page/${String(i)}` });
            const response = await fetch(`${ADDRESS}/links`, { method: "POST", body });
            if (response.status !== 201) throw new Error(`Creating a link returned ${String(response.status)}`);
            return ((await response.json()) as { code: string }).code;
        })
    );
}

/** Sends a fixed number of requests at a fixed rate, and does not follow the redirects. */
function redirect(codes: string[], seconds: number): Promise<autocannon.Result> {
    let next = 0;
    return autocannon({
        url: ADDRESS,
        connections: 10,
        overallRate: REDIRECTS_PER_SECOND,
        amount: REDIRECTS_PER_SECOND * seconds,
        // Picks each link as it goes. Listing all 1,000 up front makes autocannon start about 100 ms late,
        // and it counts that delay as slow responses.
        requests: [{ setupRequest: (request) => ({ ...request, path: `/s/${codes[next++ % codes.length] ?? ""}` }) }],
    });
}

function report(name: string, result: autocannon.Result) {
    const expected = REDIRECTS_PER_SECOND * RUN_SECONDS;
    const rate = result["3xx"] / result.duration;
    const { p50, p99, max } = result.latency;
    const passed = p99 <= MAX_P99_MS && result["3xx"] === expected && rate >= REDIRECTS_PER_SECOND * 0.98;
    console.log(
        `${passed ? "✓" : "✗"} ${name}: ${String(result["3xx"])} of ${String(expected)} redirected, ` +
            `${rate.toFixed(0)}/s, p50 ${String(p50)} ms, p99 ${String(p99)} ms, max ${String(max)} ms`
    );
    if (!passed) process.exitCode = 1;
}

async function checkClickCount(code: string, redirects: number) {
    const stats = (await (await fetch(`${ADDRESS}/stats/${code}`)).json()) as { click_count: number };
    const passed = stats.click_count === redirects;
    console.log(`${passed ? "✓" : "✗"} Its click_count is ${String(stats.click_count)} after ${String(redirects)} redirects`);
    if (!passed) process.exitCode = 1;
}

function gigabytes(bytes: number): string {
    return (bytes / 1024 ** 3).toFixed(0);
}
