import { DatabaseSync } from "node:sqlite";
import type { Link } from "../domain/link.js";
import type { LinkStore } from "../domain/linkStore.js";

/**
 * Keeps links in one SQLite file, so they survive restarts (NFR-11). For one small server, not for full traffic.
 * Each method is a single SQL statement, so each is atomic. Times are stored as milliseconds since 1970 (UTC).
 */
export class SqliteLinkStore implements LinkStore {
    private readonly db: DatabaseSync;

    constructor(path: string) {
        this.db = new DatabaseSync(path);
        this.db.exec(`
            PRAGMA journal_mode = WAL;
            PRAGMA synchronous = NORMAL;
            PRAGMA busy_timeout = 2000;
            CREATE TABLE IF NOT EXISTS links (
                code TEXT PRIMARY KEY,
                long_url TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                expires_at INTEGER NOT NULL,
                click_count INTEGER NOT NULL,
                last_accessed_at INTEGER
            ) STRICT, WITHOUT ROWID;
            CREATE INDEX IF NOT EXISTS links_expires_at ON links (expires_at);
        `);
    }

    // `async` turns a thrown SQLite error into a rejected promise, as the interface requires.
    // eslint-disable-next-line @typescript-eslint/require-await
    async insertIfAbsent(link: Link): Promise<"inserted" | "code_taken"> {
        const { changes } = this.db
            .prepare("INSERT INTO links VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (code) DO NOTHING")
            .run(
                link.code,
                link.longUrl,
                link.createdAt.getTime(),
                link.expiresAt.getTime(),
                link.clickCount,
                link.lastAccessedAt?.getTime() ?? null,
            );
        return Number(changes) === 1 ? "inserted" : "code_taken";
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async find(code: string): Promise<Link | null> {
        const row = this.db.prepare("SELECT * FROM links WHERE code = ?").get(code);
        if (!row) return null;
        return {
            code: String(row.code),
            longUrl: String(row.long_url),
            createdAt: new Date(Number(row.created_at)),
            expiresAt: new Date(Number(row.expires_at)),
            clickCount: Number(row.click_count),
            lastAccessedAt: row.last_accessed_at === null ? null : new Date(Number(row.last_accessed_at)),
        };
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async recordClick(code: string, now: Date): Promise<"recorded" | "not_found"> {
        const { changes } = this.db
            .prepare(
                `UPDATE links SET click_count = click_count + 1,
                 last_accessed_at = MAX(COALESCE(last_accessed_at, ?1), ?1) WHERE code = ?2`,
            )
            .run(now.getTime(), code);
        return Number(changes) === 1 ? "recorded" : "not_found";
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async deleteExpired(now: Date): Promise<number> {
        return Number(this.db.prepare("DELETE FROM links WHERE expires_at <= ?").run(now.getTime()).changes);
    }
}
