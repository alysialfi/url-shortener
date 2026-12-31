import { describe, expect, it } from "vitest";
import { InMemoryLinkStore } from "../../storage/inMemoryLinkStore.js";
import { followLink } from "../followLink.js";
import type { LinkStore } from "../linkStore.js";

const NOW = new Date("2027-01-01T09:00:00.000Z");
const LINK = {
    code: "aaaaaaa",
    longUrl: "https://example.com/",
    createdAt: NOW,
    expiresAt: new Date("2027-01-02T09:00:00.000Z"),
    clickCount: 0,
    lastAccessedAt: null,
};

async function setup(recordClick?: LinkStore["recordClick"]) {
    const store: LinkStore = new InMemoryLinkStore();
    await store.insertIfAbsent(LINK);
    if (recordClick) store.recordClick = recordClick;
    return { store, follow: () => followLink({ store, now: () => NOW }, "aaaaaaa") };
}

describe("followLink", () => {
    it("[FR-9] saves the click and its time", async () => {
        const { store, follow } = await setup();

        expect(await follow()).toEqual({ ok: true, longUrl: LINK.longUrl, click: { saved: true } });
        expect(await store.find("aaaaaaa")).toEqual({ ...LINK, clickCount: 1, lastAccessedAt: NOW });
    });

    it("[FR-9] does not answer until the click is saved", async () => {
        const save = Promise.withResolvers<"recorded">();
        const { follow } = await setup(() => save.promise);
        let answered = false;

        const result = follow().then(() => (answered = true));
        await new Promise(setImmediate); // Lets everything that is not waiting for the save finish.
        expect(answered).toBe(false);

        save.resolve("recorded");
        await result;
        expect(answered).toBe(true);
    });

    it("[FR-11] still returns the URL when storage cannot save the click, and tries only once", async () => {
        const error = new Error("storage is down");
        let attempts = 0;
        const { follow } = await setup(() => {
            attempts += 1;
            return Promise.reject(error);
        });

        expect(await follow()).toEqual({ ok: true, longUrl: LINK.longUrl, click: { saved: false, error } });
        expect(attempts).toBe(1);
    });

    it("[FR-11] still returns the URL when the link was deleted before the click was saved", async () => {
        const { follow } = await setup(() => Promise.resolve("not_found"));

        expect(await follow()).toEqual({ ok: true, longUrl: LINK.longUrl, click: { saved: false } });
    });

    it("[FR-11] fails when the link cannot be looked up", async () => {
        const { store, follow } = await setup();
        store.find = () => Promise.reject(new Error("storage is down"));

        await expect(follow()).rejects.toThrow("storage is down");
    });
});
