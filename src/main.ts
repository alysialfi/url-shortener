import { serve } from "@hono/node-server";
import { createApp } from "./http/app.js";
import { createLogger } from "./http/logger.js";
import { systemMonotonicMicros } from "./http/timing.js";

const DEFAULT_PORT = 3000;

const log = createLogger({
    write: (line) => process.stdout.write(`${line}\n`),
    now: () => new Date(),
});
const app = createApp({ log, monotonicMicros: systemMonotonicMicros });

serve({ fetch: app.fetch, port: Number(process.env.PORT ?? DEFAULT_PORT) }, () => {
    log({ level: "info", event: "started" });
});
