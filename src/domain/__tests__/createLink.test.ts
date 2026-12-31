import { describe, expect, it } from "vitest";
import { InMemoryLinkStore } from "../../storage/inMemoryLinkStore.js";
import { createLink } from "../createLink.js";
import type { LinkStore } from "../linkStore.js";

const NOW = new Date("2027-01-01T09:00:00.000Z");
const URL_OK = "https://example.com/docs";

/** Uses the given codes in order, then fails, so a test notices an attempt it did not expect. */
function setup(codes: string[] = ["aaaaaaa"]) {
    const store: LinkStore = new InMemoryLinkStore();
    const remaining = [...codes];
    const generateCode = () => {
        const code = remaining.shift();
        if (code === undefined) throw new Error("asked for more codes than expected");
        return code;
    };
    const create = (longUrl: unknown, ttlSeconds?: unknown) =>
        createLink({ store, generateCode, now: () => NOW }, { longUrl, ttlSeconds });
    return { store, create, remaining };
}

describe("createLink", () => {
    it("[FR-1] stores a new link with no clicks", async () => {
        const { store, create } = setup();

        const result = await create(URL_OK);

        const link = {
            code: "aaaaaaa",
            longUrl: URL_OK,
            createdAt: NOW,
            expiresAt: new Date("2027-01-02T09:00:00.000Z"),
            clickCount: 0,
            lastAccessedAt: null,
        };
        expect(result).toEqual({ ok: true, link });
        expect(await store.find("aaaaaaa")).toEqual(link);
    });

    it("[FR-1] makes two links when the same URL is submitted twice", async () => {
        const { store, create } = setup(["aaaaaaa", "bbbbbbb"]);

        await create(URL_OK);
        await create(URL_OK);

        expect((await store.find("aaaaaaa"))?.longUrl).toBe(URL_OK);
        expect((await store.find("bbbbbbb"))?.longUrl).toBe(URL_OK);
    });

    it.each([
        ["https://example.com", "https://example.com/"],
        ["https://example.com/ü", "https://example.com/%C3%BC"],
        ["https://例え.jp/", "https://xn--r8jz45g.jp/"],
        ["https://example.com/😀", "https://example.com/%F0%9F%98%80"],
        ["https://example.com/a b", "https://example.com/a%20b"],
        ["https://example.com/%C3%BC", "https://example.com/%C3%BC"],
        ["https://example.com/a\r\nSet-Cookie: x=1", "https://example.com/aSet-Cookie:%20x=1"],
        ["HTTP://EXAMPLE.com:80/A?b=1#c", "http://example.com/A?b=1#c"],
    ])("[FR-2] stores %j in standard form", async (submitted, stored) => {
        const { store, create } = setup();

        await create(submitted);

        const longUrl = (await store.find("aaaaaaa"))?.longUrl;
        expect(longUrl).toBe(stored);
        expect(() => new Headers({ Location: longUrl ?? "" })).not.toThrow();
    });

    it.each([
        ["a missing URL", undefined, "url_invalid"],
        ["null", null, "url_invalid"],
        ["a number", 42, "url_invalid"],
        ["an empty string", "", "url_invalid"],
        ["text that is not a URL", "not a url", "url_invalid"],
        ["a relative URL", "/docs", "url_invalid"],
        ["a URL without a scheme", "example.com/docs", "url_invalid"],
        ["a space in the host", "https://exa mple.com", "url_invalid"],
        ["javascript:", "javascript:alert(1)", "url_scheme_not_allowed"],
        ["file:", "file:///etc/passwd", "url_scheme_not_allowed"],
        ["ftp:", "ftp://example.com/x", "url_scheme_not_allowed"],
        ["a username", "https://user@example.com/", "url_has_credentials"],
        ["a password", "https://:secret@example.com/", "url_has_credentials"],
        ["2,049 characters", urlOfLength(2_049), "url_too_long"],
        ["a URL that grows past the limit in standard form", `https://example.com/${"例".repeat(300)}`, "url_too_long"],
        ["a too-long value that is not a URL (length is checked first)", "x".repeat(2_049), "url_too_long"],
        ["a wrong scheme with a username (scheme is checked first)", "ftp://user@example.com/", "url_scheme_not_allowed"],
    ])("[FR-3] rejects %s", async (_name, longUrl, reason) => {
        const { store, create } = setup();

        expect(await create(longUrl)).toEqual({ ok: false, reason });
        expect(await store.find("aaaaaaa")).toBeNull();
    });

    it("[FR-3] accepts exactly 2,048 characters", async () => {
        const { create } = setup();

        expect(await create(urlOfLength(2_048))).toMatchObject({ ok: true });
    });

    it.each([
        [undefined, "2027-01-02T09:00:00.000Z"],
        [60, "2027-01-01T09:01:00.000Z"],
        [2_592_000, "2027-01-31T09:00:00.000Z"],
    ])("[FR-4] turns ttl_seconds %s into expiry %s", async (ttlSeconds, expiresAt) => {
        const { create } = setup();

        expect(await create(URL_OK, ttlSeconds)).toMatchObject({ ok: true, link: { expiresAt: new Date(expiresAt) } });
    });

    it.each([59, 2_592_001, 0, -60, 60.5, NaN, "3600", null, true, [3600]])(
        "[FR-4] rejects ttl_seconds %j",
        async (ttlSeconds) => {
            const { store, create } = setup();

            expect(await create(URL_OK, ttlSeconds)).toEqual({ ok: false, reason: "ttl_invalid" });
            expect(await store.find("aaaaaaa")).toBeNull();
        }
    );

    it("[FR-5] checks the URL before the TTL", async () => {
        const { create } = setup();

        expect(await create("not a url", 1)).toEqual({ ok: false, reason: "url_invalid" });
    });

    it("[FR-7] tries a new code when one is taken, and leaves the first link unchanged", async () => {
        const { store, create } = setup(["aaaaaaa", "aaaaaaa", "bbbbbbb"]);
        await create("https://example.com/first");

        const second = await create("https://example.com/second");

        expect(second).toMatchObject({ ok: true, link: { code: "bbbbbbb" } });
        expect((await store.find("aaaaaaa"))?.longUrl).toBe("https://example.com/first");
    });

    it("[FR-7] succeeds on the fifth attempt", async () => {
        const { create } = setup(["aaaaaaa", ...Array<string>(4).fill("aaaaaaa"), "bbbbbbb"]);
        await create(URL_OK);

        expect(await create(URL_OK)).toMatchObject({ ok: true, link: { code: "bbbbbbb" } });
    });

    it("[FR-7] gives up after exactly 5 taken codes and stores nothing", async () => {
        const { store, create, remaining } = setup(["aaaaaaa", ...Array<string>(5).fill("aaaaaaa"), "unused2"]);
        await create("https://example.com/first");

        expect(await create("https://example.com/second")).toEqual({ ok: false, reason: "code_unavailable" });
        expect(remaining).toEqual(["unused2"]);
        expect((await store.find("aaaaaaa"))?.longUrl).toBe("https://example.com/first");
    });

    it("[FR-7] gives two simultaneous requests for one code two separate links", async () => {
        const { store, create } = setup(["aaaaaaa", "aaaaaaa", "bbbbbbb"]);

        await Promise.all([create("https://example.com/first"), create("https://example.com/second")]);

        const urls = [(await store.find("aaaaaaa"))?.longUrl, (await store.find("bbbbbbb"))?.longUrl];
        expect(urls.sort()).toEqual(["https://example.com/first", "https://example.com/second"]);
    });
});

function urlOfLength(length: number): string {
    return "https://example.com/".padEnd(length, "a");
}
