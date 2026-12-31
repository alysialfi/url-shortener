import { describe, expect, it } from "vitest";
import { InMemoryLinkStore } from "../../storage/inMemoryLinkStore.js";
import { createLink } from "../createLink.js";
import { followLink } from "../followLink.js";
import type { LinkStore } from "../linkStore.js";

const CREATED = new Date("2027-01-01T09:00:00.000Z");
const EXPIRES = new Date("2027-01-01T09:01:00.000Z");

async function setup() {
    const store: LinkStore = new InMemoryLinkStore();
    const input = { longUrl: "https://example.com/", ttlSeconds: 60 };
    await createLink({ store, now: () => CREATED, generateCode: () => "aaaaaaa" }, input);
    const followAt = (millisecondsFromExpiry: number) =>
        followLink({ store, now: () => new Date(EXPIRES.getTime() + millisecondsFromExpiry) }, "aaaaaaa");
    return { store, followAt };
}

describe("expiry", () => {
    it("[FR-13] is active 1 ms before expires_at", async () => {
        const { followAt } = await setup();

        expect(await followAt(-1)).toMatchObject({ ok: true });
    });

    it.each([0, 1])("[FR-13] is expired %i ms after expires_at", async (milliseconds) => {
        const { followAt } = await setup();

        expect(await followAt(milliseconds)).toEqual({ ok: false });
    });

    it("[FR-13] is not extended by a click", async () => {
        const { store, followAt } = await setup();

        await followAt(-1);

        expect((await store.find("aaaaaaa"))?.expiresAt).toEqual(EXPIRES);
        expect(await followAt(0)).toEqual({ ok: false });
    });
});
