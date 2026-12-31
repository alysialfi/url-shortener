export type LogEntry = {
    level: "info" | "warn" | "error";
    event: string;
    method?: string;
    /** The route pattern, never the real path, because a path can contain a short code. */
    route?: string;
    status?: number;
    duration_micros?: number;
    /** The API error code. */
    reason?: string;
    error_type?: string;
    deleted_count?: number;
};

export type Log = (entry: LogEntry) => void;

// `satisfies` makes this list and the type above agree: a name that is not in LogEntry does not compile.
const APPROVED_FIELDS = [
    "level",
    "event",
    "method",
    "route",
    "status",
    "duration_micros",
    "reason",
    "error_type",
    "deleted_count",
] as const satisfies readonly (keyof LogEntry)[];

/** Copies only approved fields, so private data stays out even if a caller bypasses the type check (NFR-2). */
export function createLogger(options: { write: (line: string) => void; now: () => Date }): Log {
    return (entry) => {
        const approved = APPROVED_FIELDS.map((field) => [field, entry[field]] as const);
        options.write(JSON.stringify({ time: options.now().toISOString(), ...Object.fromEntries(approved) }));
    };
}
