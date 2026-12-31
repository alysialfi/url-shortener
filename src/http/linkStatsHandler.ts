import type { Context } from "hono";
import { findActiveLink } from "../domain/activeLink.js";
import type { LinkStore } from "../domain/linkStore.js";
import { errorResponse, type AppEnv } from "./errors.js";

export const LINK_STATS_ROUTE = "/stats/:code";

export function handleLinkStats({ store, now }: { store: LinkStore; now: () => Date }) {
    return async (c: Context<AppEnv, typeof LINK_STATS_ROUTE>) => {
        const link = await findActiveLink(store, c.req.param("code"), now());
        if (!link) return errorResponse(c, "link_not_found");

        return c.json({
            long_url: link.longUrl,
            created_at: link.createdAt.toISOString(),
            expires_at: link.expiresAt.toISOString(),
            click_count: link.clickCount,
            last_accessed_at: link.lastAccessedAt?.toISOString() ?? null,
        });
    };
}
