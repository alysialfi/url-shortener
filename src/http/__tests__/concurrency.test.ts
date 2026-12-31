import { describe, expect, it } from "vitest";
import type { LinkStore } from "../../domain/linkStore.js";
import { InMemoryLinkStore } from "../../storage/inMemoryLinkStore.js";
import { createTestApp } from "./testApp.js";

const REQUESTS = 200;

/** Opens one link many times at once and returns how many redirects were sent and how many clicks were saved. */
async function openAtOnce(store: LinkStore) {
    const { app } = createTestApp({ store });
    await app.request("/links", { method: "POST", body: JSON.stringify({ long_url: "https://example.com/" }) });

    const responses = await Promise.all(Array.from({ length: REQUESTS }, async () => app.request("/s/aaaaaaa")));

    const redirects = responses.filter((response) => response.status === 302).length;
    return { redirects, clicks: (await store.find("aaaaaaa"))?.clickCount };
}

/** Broken on purpose: it reads the count, lets other requests run, and then saves the count plus one. */
function createStoreThatLosesClicks(): LinkStore {
    const store: LinkStore = new InMemoryLinkStore();
    const counts = new Map<string, number>();
    const find = store.find.bind(store);
    store.find = async (code) => {
        const link = await find(code);
        return link && { ...link, clickCount: counts.get(code) ?? 0 };
    };
    store.recordClick = async (code) => {
        const count = counts.get(code) ?? 0;
        await Promise.resolve();
        counts.set(code, count + 1);
        return "recorded";
    };
    return store;
}

describe("concurrent redirects", () => {
    it("[NFR-4] counts every one of 200 simultaneous redirects", async () => {
        expect(await openAtOnce(new InMemoryLinkStore())).toEqual({ redirects: REQUESTS, clicks: REQUESTS });
    });

    it("[NFR-4] would notice lost clicks: a store with a gap between read and save fails the same check", async () => {
        const { redirects, clicks } = await openAtOnce(createStoreThatLosesClicks());

        expect(redirects).toBe(REQUESTS);
        expect(clicks).toBeLessThan(REQUESTS);
    });
});
