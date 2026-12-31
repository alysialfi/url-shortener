import { expect, it } from "vitest";
import type { LogEntry } from "../logger.js";
import { createSweepLog } from "../sweepLog.js";

it("[FR-14] logs how many links a sweep deleted, and a failure by its type only", () => {
    const entries: LogEntry[] = [];
    const sweepLog = createSweepLog((entry) => entries.push(entry));

    sweepLog.onFinished(3);
    sweepLog.onFailed(new TypeError("private detail"));

    expect(entries).toEqual([
        { level: "info", event: "sweep_finished", deleted_count: 3 },
        { level: "error", event: "sweep_failed", error_type: "TypeError" },
    ]);
});
