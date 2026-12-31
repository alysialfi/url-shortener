import { expect, it } from "vitest";
import { generateCode } from "../../domain/codeGenerator.js";
import type { LinkStore } from "../../domain/linkStore.js";
import { InMemoryLinkStore } from "../../storage/inMemoryLinkStore.js";
import { createTestApp } from "./testApp.js";

const STORED_LINKS = 100_000;
const REDIRECTS = 1_000;
const MAX_MEDIAN_MS = 0.5;

it("[NFR-5] redirects in at most 0.5 ms (median) with 100,000 stored links", { timeout: 30_000 }, async () => {
    const store: LinkStore = new InMemoryLinkStore();
    const codes = await fillStore(store);
    const { app } = createTestApp({ store });

    const durations: number[] = [];
    // Evenly spaced codes, so every redirect opens a different link.
    for (let i = 0; i < REDIRECTS; i++) {
        const startedAt = performance.now();
        const response = await app.request(`/s/${codes[i * (STORED_LINKS / REDIRECTS)] ?? ""}`);
        durations.push(performance.now() - startedAt);
        expect(response.status).toBe(302);
    }

    const median = durations.sort((a, b) => a - b)[REDIRECTS / 2] ?? Infinity;
    console.log(`Median redirect: ${median.toFixed(3)} ms`);
    expect(median).toBeLessThanOrEqual(MAX_MEDIAN_MS);
});

async function fillStore(store: LinkStore): Promise<string[]> {
    const createdAt = new Date("2027-01-01T09:00:00.000Z");
    const expiresAt = new Date("2027-01-02T09:00:00.000Z");
    const codes: string[] = [];
    while (codes.length < STORED_LINKS) {
        const code = generateCode();
        const longUrl = `https://example.com/page/${String(codes.length)}`;
        const link = { code, longUrl, createdAt, expiresAt, clickCount: 0, lastAccessedAt: null };
        if ((await store.insertIfAbsent(link)) === "inserted") codes.push(code);
    }
    return codes;
}
