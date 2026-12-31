import { describe, expect, it } from "vitest";
import type { Link } from "../../domain/link.js";
import type { LinkStore } from "../../domain/linkStore.js";

const NOW = new Date("2027-01-01T09:00:00.000Z");

function linkWith(overrides: Partial<Link> = {}): Link {
    return {
        code: "aaaaaaa",
        longUrl: "https://example.com/",
        createdAt: NOW,
        expiresAt: new Date("2027-01-02T09:00:00.000Z"),
        clickCount: 0,
        lastAccessedAt: null,
        ...overrides,
    };
}

/** The guarantees in SPEC.md section 5. Every LinkStore, including a future database, must pass this suite. */
export function describeLinkStore(name: string, createStore: () => LinkStore) {
    describe(`LinkStore: ${name}`, () => {
        it("[NFR-8] finds a stored link with every field unchanged", async () => {
            const store = createStore();

            expect(await store.insertIfAbsent(linkWith())).toBe("inserted");
            expect(await store.find("aaaaaaa")).toEqual(linkWith());
        });

        it("[NFR-8] returns null for an unknown code", async () => {
            expect(await createStore().find("aaaaaaa")).toBeNull();
        });

        it("[NFR-8] keeps the stored link safe from changes to the objects passed in or returned", async () => {
            const store = createStore();
            const inserted = linkWith();
            await store.insertIfAbsent(inserted);
            inserted.clickCount = 99;
            inserted.expiresAt.setTime(0);

            const found = await store.find("aaaaaaa");
            if (found) found.longUrl = "https://changed.example/";

            expect(await store.find("aaaaaaa")).toEqual(linkWith());
        });

        it("[FR-7] refuses a taken code, even of an expired link, and leaves that link unchanged", async () => {
            const store = createStore();
            const expired = linkWith({ expiresAt: new Date("2000-01-01T00:00:00.000Z") });
            await store.insertIfAbsent(expired);

            expect(await store.insertIfAbsent(linkWith({ longUrl: "https://other.example/" }))).toBe("code_taken");
            expect(await store.find("aaaaaaa")).toEqual(expired);
        });

        it("[FR-7] lets exactly one of 100 simultaneous inserts have a code", async () => {
            const store = createStore();
            const urls = Array.from({ length: 100 }, (_, i) => `https://example.com/${String(i)}`);

            const results = await Promise.all(urls.map((longUrl) => store.insertIfAbsent(linkWith({ longUrl }))));

            expect(results.filter((result) => result === "inserted")).toHaveLength(1);
            expect((await store.find("aaaaaaa"))?.longUrl).toBe(urls[results.indexOf("inserted")]);
        });

        it("[FR-10] treats capital letters as a different code", async () => {
            const store = createStore();
            await store.insertIfAbsent(linkWith());

            expect(await store.find("AAAAAAA")).toBeNull();
            expect(await store.recordClick("AAAAAAA", NOW)).toBe("not_found");
        });

        it("[FR-9] adds one click and its time, and changes nothing else", async () => {
            const store = createStore();
            await store.insertIfAbsent(linkWith());

            expect(await store.recordClick("aaaaaaa", NOW)).toBe("recorded");
            expect(await store.find("aaaaaaa")).toEqual(linkWith({ clickCount: 1, lastAccessedAt: NOW }));
        });

        it("[FR-9] never moves the last access time back", async () => {
            const store = createStore();
            await store.insertIfAbsent(linkWith());
            const earlier = new Date(NOW.getTime() - 1);

            await store.recordClick("aaaaaaa", NOW);
            await store.recordClick("aaaaaaa", earlier);

            expect(await store.find("aaaaaaa")).toMatchObject({ clickCount: 2, lastAccessedAt: NOW });
        });

        it("[FR-9] reports a click on an unknown code as not found", async () => {
            expect(await createStore().recordClick("aaaaaaa", NOW)).toBe("not_found");
        });

        it("[FR-14] deletes links that expire at or before the given time, keeps the rest, and counts them", async () => {
            const store = createStore();
            await store.insertIfAbsent(linkWith({ code: "before2", expiresAt: new Date(NOW.getTime() - 1) }));
            await store.insertIfAbsent(linkWith({ code: "exactly", expiresAt: NOW }));
            await store.insertIfAbsent(linkWith({ code: "active2", expiresAt: new Date(NOW.getTime() + 1) }));

            expect(await store.deleteExpired(NOW)).toBe(2);
            expect(await store.find("before2")).toBeNull();
            expect(await store.find("exactly")).toBeNull();
            expect(await store.find("active2")).not.toBeNull();
            expect(await store.recordClick("exactly", NOW)).toBe("not_found");
        });

        it("[FR-14] loses no click on an active link while expired links are deleted", async () => {
            const store = createStore();
            await store.insertIfAbsent(linkWith());
            await store.insertIfAbsent(linkWith({ code: "expired", expiresAt: NOW }));

            await Promise.all([
                ...Array.from({ length: 50 }, () => store.recordClick("aaaaaaa", NOW)),
                store.deleteExpired(NOW),
                ...Array.from({ length: 50 }, () => store.recordClick("aaaaaaa", NOW)),
            ]);

            expect((await store.find("aaaaaaa"))?.clickCount).toBe(100);
        });

        it("[NFR-4] loses none of 100 simultaneous clicks", async () => {
            const store = createStore();
            await store.insertIfAbsent(linkWith());

            await Promise.all(Array.from({ length: 100 }, () => store.recordClick("aaaaaaa", NOW)));

            expect((await store.find("aaaaaaa"))?.clickCount).toBe(100);
        });
    });
}
