import type { Log, LogEntry } from "./logger.js";

export function createSweepLog(log: Log) {
    return {
        onFinished: (deletedCount: number) => {
            log({ level: "info", event: "sweep_finished", deleted_count: deletedCount });
        },
        onFailed: (error: unknown) => {
            const entry: LogEntry = { level: "error", event: "sweep_failed" };
            if (error instanceof Error) entry.error_type = error.name;
            log(entry);
        },
    };
}
