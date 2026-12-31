import { afterEach, describe, expect, it, vi } from "vitest";
import { systemMonotonicMicros } from "../timing.js";
import { runScenario, scenarios } from "./scenarios.js";
import { createTestApp } from "./testApp.js";

const HEADER = "X-Processing-Time-Micros";

describe("timing header", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it.each([
        ["/nothing-here", 404],
        ["/boom", 500],
    ])("[NFR-3] reports the time spent on %s (%i)", async (path, status) => {
        const { app } = createTestApp({ micros: [1_000, 1_250] });

        const response = await app.request(path);

        expect(response.status).toBe(status);
        expect(response.headers.get(HEADER)).toBe("250");
    });

    it.each(scenarios)("[NFR-3] is on the $status from $method $path", async (scenario) => {
        const { response } = await runScenario(scenario);

        expect(response.status).toBe(scenario.status);
        expect(response.headers.get(HEADER)).toMatch(/^\d+$/);
    });

    it("[NFR-3] uses whole microseconds that never go back, even if the wall clock does", () => {
        let wallClock = 1_000_000;
        vi.spyOn(Date, "now").mockImplementation(() => (wallClock -= 1_000));

        const first = systemMonotonicMicros();
        const second = systemMonotonicMicros();

        expect(Number.isInteger(first)).toBe(true);
        expect(second).toBeGreaterThanOrEqual(first);
    });
});
