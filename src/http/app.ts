import { Hono, type Context, type MiddlewareHandler } from "hono";
import { matchedRoutes } from "hono/route";
import type { CreateLinkDependencies } from "../domain/createLink.js";
import { handleCreateLink, limitBody } from "./createLinkHandler.js";
import { errorResponse, type AppEnv } from "./errors.js";
import { FOLLOW_LINK_ROUTE, handleFollowLink } from "./followLinkHandler.js";
import { handleLinkStats, LINK_STATS_ROUTE } from "./linkStatsHandler.js";
import { handlePage, PAGE_ROUTE } from "./pageHandler.js";
import type { Log, LogEntry } from "../logging/logger.js";

export type AppDependencies = CreateLinkDependencies & {
    log: Log;
    monotonicMicros: () => number;
    /** Where short links are served, without a slash at the end. */
    baseUrl: string;
};

const ALL_ROUTES = "/*";

export function createApp(dependencies: AppDependencies) {
    const { log, monotonicMicros } = dependencies;
    const app = new Hono<AppEnv>();

    // Runs around every request, including unknown paths and failures, so no response can miss the header or the log.
    const measureAndLog: MiddlewareHandler<AppEnv> = async (c, next) => {
        const startedAt = monotonicMicros();
        await next();
        const durationMicros = monotonicMicros() - startedAt;
        c.res.headers.set("X-Processing-Time-Micros", String(durationMicros));
        log(requestLogEntry(c, durationMicros));
    };

    app.use(ALL_ROUTES, measureAndLog);
    app.get(PAGE_ROUTE, handlePage);
    app.post("/links", limitBody, handleCreateLink(dependencies));
    app.get(FOLLOW_LINK_ROUTE, handleFollowLink(dependencies));
    app.get(LINK_STATS_ROUTE, handleLinkStats(dependencies));

    app.notFound((c) => errorResponse(c, "route_not_found"));
    app.onError((_error, c) => errorResponse(c, "internal_error"));

    return app;
}

function requestLogEntry(c: Context<AppEnv>, durationMicros: number): LogEntry {
    const entry: LogEntry = {
        level: c.res.status >= 500 ? "error" : "info",
        event: "request",
        method: c.req.method,
        route: routePattern(c),
        status: c.res.status,
        duration_micros: durationMicros,
    };
    const reason = c.get("errorCode");
    if (reason) entry.reason = reason;
    // The error's message can contain private data, so only its type is logged.
    if (c.error) entry.error_type = c.error.name;
    return entry;
}

function routePattern(c: Context<AppEnv>): string {
    const route = matchedRoutes(c).findLast(({ path }) => path !== ALL_ROUTES);
    return route?.path ?? "unmatched";
}
