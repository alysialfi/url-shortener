import { serve } from "@hono/node-server";
import { generateCode } from "./domain/codeGenerator.js";
import { createApp } from "./http/app.js";
import { createLogger } from "./logging/logger.js";
import { systemMonotonicMicros } from "./http/timing.js";
import { InMemoryLinkStore } from "./storage/inMemoryLinkStore.js";

const port = Number(process.env.PORT ?? 3000);
const baseUrl = (process.env.BASE_URL ?? `http://localhost:${String(port)}`).replace(/\/+$/, "");
const now = () => new Date();

const log = createLogger({
    write: (line) => process.stdout.write(`${line}\n`),
    now,
});
const app = createApp({
    log,
    monotonicMicros: systemMonotonicMicros,
    baseUrl,
    store: new InMemoryLinkStore(),
    now,
    generateCode,
});

serve({ fetch: app.fetch, port }, () => {
    log({ level: "info", event: "started" });
});
