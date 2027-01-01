import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SqliteLinkStore } from "../sqliteLinkStore.js";

describe("SQLite file", () => {
    let folder: string;
    beforeEach(() => {
        folder = mkdtempSync(join(tmpdir(), "links-"));
    });
    afterEach(() => {
        rmSync(folder, { recursive: true });
    });

    it("[NFR-11] keeps links and their clicks when the service starts again", async () => {
        const path = join(folder, "links.db");
        const createdAt = new Date("2027-01-01T09:00:00.000Z");
        const expiresAt = new Date("2027-01-02T09:00:00.000Z");
        const link = { code: "aaaaaaa", longUrl: "https://example.com/", createdAt, expiresAt, clickCount: 0, lastAccessedAt: null };
        const beforeRestart = new SqliteLinkStore(path);
        await beforeRestart.insertIfAbsent(link);
        await beforeRestart.recordClick("aaaaaaa", createdAt);

        const afterRestart = new SqliteLinkStore(path);

        expect(await afterRestart.find("aaaaaaa")).toEqual({ ...link, clickCount: 1, lastAccessedAt: createdAt });
    });
});
