import { createApp } from "../app.js";
import { createLogger } from "../logger.js";

/** An app whose log lines and clock the test controls. `/boom` fails the way a broken dependency would. */
export function createTestApp(options: { micros?: number[] } = {}) {
    const lines: string[] = [];
    const micros = [...(options.micros ?? [])];
    const app = createApp({
        log: createLogger({
            write: (line) => lines.push(line),
            now: () => new Date("2027-01-01T09:00:00.000Z"),
        }),
        monotonicMicros: () => micros.shift() ?? 0,
    });
    app.get("/boom", () => {
        throw new TypeError("secret detail from 203.0.113.77");
    });
    const logs = () => lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    return { app, lines, logs };
}
