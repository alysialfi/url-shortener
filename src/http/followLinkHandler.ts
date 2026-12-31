import type { Context } from "hono";
import { followLink } from "../domain/followLink.js";
import type { LinkStore } from "../domain/linkStore.js";
import { errorResponse, type AppEnv } from "./errors.js";
import type { Log, LogEntry } from "../logging/logger.js";

export const FOLLOW_LINK_ROUTE = "/s/:code";

export function handleFollowLink({ log, ...dependencies }: { store: LinkStore; now: () => Date; log: Log }) {
    return async (c: Context<AppEnv, typeof FOLLOW_LINK_ROUTE>) => {
        const result = await followLink(dependencies, c.req.param("code"));
        if (!result.ok) return errorResponse(c, "link_not_found");

        if (!result.click.saved) log(clickNotSavedEntry(result.click.error));
        c.header("Cache-Control", "no-store");
        return c.redirect(result.longUrl, 302);
    };
}

function clickNotSavedEntry(error: unknown): LogEntry {
    const entry: LogEntry = { level: "error", event: "click_not_saved", route: FOLLOW_LINK_ROUTE };
    if (error instanceof Error) entry.error_type = error.name;
    return entry;
}
