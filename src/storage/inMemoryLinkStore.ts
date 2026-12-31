import type { Link } from "../domain/link.js";
import type { LinkStore } from "../domain/linkStore.js";

/**
 * Keeps links in this process only, so they are lost on restart and not shared between instances.
 *
 * Each method is atomic because it has no `await`: Node runs it to the end before it handles another request.
 */
export class InMemoryLinkStore implements LinkStore {
    private readonly links = new Map<string, Link>();

    insertIfAbsent(link: Link): Promise<"inserted" | "code_taken"> {
        if (this.links.has(link.code)) return Promise.resolve("code_taken");
        this.links.set(link.code, structuredClone(link));
        return Promise.resolve("inserted");
    }

    find(code: string): Promise<Link | null> {
        return Promise.resolve(structuredClone(this.links.get(code) ?? null));
    }

    recordClick(code: string, now: Date): Promise<"recorded" | "not_found"> {
        const link = this.links.get(code);
        if (!link) return Promise.resolve("not_found");
        link.clickCount += 1;
        if (!link.lastAccessedAt || now > link.lastAccessedAt) link.lastAccessedAt = new Date(now);
        return Promise.resolve("recorded");
    }

    deleteExpired(now: Date): Promise<number> {
        let deletedCount = 0;
        for (const [code, link] of this.links) {
            if (link.expiresAt <= now) {
                this.links.delete(code);
                deletedCount += 1;
            }
        }
        return Promise.resolve(deletedCount);
    }
}
