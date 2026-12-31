import type { LinkStore } from "../../domain/linkStore.js";
import { InMemoryLinkStore } from "../../storage/inMemoryLinkStore.js";
import { createApp } from "../app.js";
import { createLogger } from "../../logging/logger.js";

type TestAppOptions = {
    micros?: number[];
    store?: LinkStore;
    generateCode?: () => string;
};

/** An app whose log lines, clocks, codes and storage the test controls. `/boom` always fails unexpectedly. */
export function createTestApp(options: TestAppOptions = {}) {
    const clock = { now: new Date("2027-01-01T09:00:00.000Z") };
    const now = () => clock.now;
    const lines: string[] = [];
    const micros = [...(options.micros ?? [])];
    const store = options.store ?? new InMemoryLinkStore();
    const app = createApp({
        log: createLogger({ write: (line) => lines.push(line), now }),
        monotonicMicros: () => micros.shift() ?? 0,
        baseUrl: "https://sho.rt",
        store,
        now,
        generateCode: options.generateCode ?? (() => "aaaaaaa"),
    });
    app.get("/boom", () => {
        throw new TypeError("secret detail from 203.0.113.77");
    });
    const logs = () => lines.map((line) => JSON.parse(line) as Record<string, unknown>);
    return { app, store, clock, lines, logs };
}
