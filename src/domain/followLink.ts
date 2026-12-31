import { findActiveLink } from "./activeLink.js";
import type { LinkStore } from "./linkStore.js";

export type ClickOutcome = { saved: true } | { saved: false; error?: unknown };

export type FollowLinkResult = { ok: true; longUrl: string; click: ClickOutcome } | { ok: false };

export async function followLink(
    { store, now }: { store: LinkStore; now: () => Date },
    code: string
): Promise<FollowLinkResult> {
    const clickedAt = now();
    const link = await findActiveLink(store, code, clickedAt);
    if (!link) return { ok: false };

    return { ok: true, longUrl: link.longUrl, click: await saveClick(store, code, clickedAt) };
}

/** Never throws: a working link matters more than an exact count (A-4, FR-11). */
async function saveClick(store: LinkStore, code: string, clickedAt: Date): Promise<ClickOutcome> {
    try {
        return { saved: (await store.recordClick(code, clickedAt)) === "recorded" };
    } catch (error) {
        return { saved: false, error };
    }
}
