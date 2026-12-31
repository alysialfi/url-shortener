import { describe, expect, it } from "vitest";
import { createLogger, type LogEntry } from "../../logging/logger.js";
import { createTestApp } from "./testApp.js";

describe("private logs", () => {
    it("[NFR-2] writes one line with only approved fields for each request", async () => {
        const { app, logs } = createTestApp({ micros: [1_000, 1_250] });

        await app.request("/nothing-here");

        expect(logs()).toEqual([
            {
                time: "2027-01-01T09:00:00.000Z",
                level: "info",
                event: "request",
                method: "GET",
                route: "unmatched",
                status: 404,
                duration_micros: 250,
                reason: "route_not_found",
            },
        ]);
    });

    it("[NFR-2] logs a failure by its type and route pattern only", async () => {
        const { app, logs } = createTestApp();

        await app.request("/boom");

        expect(logs()).toEqual([
            expect.objectContaining({
                level: "error",
                route: "/boom",
                status: 500,
                reason: "internal_error",
                error_type: "TypeError",
            }),
        ]);
    });

    it.each(["/private-path?email=private-query", "/boom?email=private-query"])(
        "[NFR-2] keeps the caller's details out of the log for %s",
        async (path) => {
            const { app, lines } = createTestApp();

            await app.request(path, {
                headers: {
                    "X-Forwarded-For": "203.0.113.77",
                    "User-Agent": "private-agent",
                    Referer: "https://private-referer.example",
                    Cookie: "session=private-cookie",
                },
            });

            expect(lines).toHaveLength(1);
            expect(lines.join()).not.toMatch(/203\.0\.113\.77|private|secret/);
        }
    );

    it("[NFR-2] drops a field that is not approved, even if the type check is bypassed", () => {
        const lines: string[] = [];
        const log = createLogger({ write: (line) => lines.push(line), now: () => new Date(0) });
        // @ts-expect-error `ip` is not an approved field, so this must not compile.
        const entry: LogEntry = { level: "info", event: "request", ip: "203.0.113.77" };

        log(entry);

        expect(lines).toEqual(['{"time":"1970-01-01T00:00:00.000Z","level":"info","event":"request"}']);
    });
});
