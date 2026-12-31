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
}
