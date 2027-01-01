import { serve } from "@hono/node-server";
import { generateCode } from "./domain/codeGenerator.js";
import { startSweeps } from "./domain/sweep.js";
import { createApp } from "./http/app.js";
import { systemMonotonicMicros } from "./http/timing.js";
import { createLogger } from "./logging/logger.js";
import { createSweepLog } from "./logging/sweepLog.js";
import { InMemoryLinkStore } from "./storage/inMemoryLinkStore.js";
import { SqliteLinkStore } from "./storage/sqliteLinkStore.js";

const port = Number(process.env.PORT ?? 3000);
const baseUrl = (process.env.BASE_URL ?? `http://localhost:${String(port)}`).replace(/\/+$/, "");
const host = process.env.HOST;
const dbPath = process.env.DB_PATH;
const now = () => new Date();

const log = createLogger({
    write: (line) => process.stdout.write(`${line}\n`),
    now,
});
const store = dbPath ? new SqliteLinkStore(dbPath) : new InMemoryLinkStore();
const app = createApp({
    log,
    monotonicMicros: systemMonotonicMicros,
    baseUrl,
    store,
    now,
    generateCode,
});

startSweeps({ store, now, ...createSweepLog(log) });
serve({ fetch: app.fetch, port, ...(host && { hostname: host }) }, () => {
    log({ level: "info", event: "started" });
});
