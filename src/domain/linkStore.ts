import type { Link } from "./link.js";

/** Where links are kept. Business logic owns this interface, so storage can be replaced without changing it (NFR-8). */
export interface LinkStore {
    /** Checks and inserts in one atomic step, so two requests can never both get the same code. */
    insertIfAbsent(link: Link): Promise<"inserted" | "code_taken">;
    /** Returns expired links too. Changing the result does not change the stored link. */
    find(code: string): Promise<Link | null>;
    /**
     * Adds 1 to the click count and moves the last access time forward, never back, in one atomic step.
     * Does not check expiry.
     */
    recordClick(code: string, now: Date): Promise<"recorded" | "not_found">;
    /** Deletes links with `expiresAt <= now` and returns how many. Safe alongside every other operation. */
    deleteExpired(now: Date): Promise<number>;
}
