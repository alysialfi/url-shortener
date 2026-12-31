import type { Link } from "./link.js";
import type { LinkStore } from "./linkStore.js";

/** The only place that decides whether a link has expired (FR-13). */
export async function findActiveLink(store: LinkStore, code: string, now: Date): Promise<Link | null> {
    const link = await store.find(code);
    return link && now.getTime() < link.expiresAt.getTime() ? link : null;
}
