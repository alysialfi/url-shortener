import { describe, expect, it } from "vitest";
import { createTestApp } from "./testApp.js";

async function setup() {
    const test = createTestApp();
    await test.app.request("/links", {
        method: "POST",
        body: JSON.stringify({ long_url: "https://example.com/ü?a=1#top", ttl_seconds: 60 }),
    });
    test.lines.length = 0;
    const clicks = async () => (await test.store.find("aaaaaaa"))?.clickCount;
    return { ...test, clicks };
}

describe("GET /s/{code}", () => {
    it("[FR-8] redirects an active code to the stored URL and forbids caching", async () => {
        const { app, clicks } = await setup();

        const response = await app.request("/s/aaaaaaa");

        expect(response.status).toBe(302);
        expect(response.headers.get("Location")).toBe("https://example.com/%C3%BC?a=1#top");
        expect(response.headers.get("Cache-Control")).toBe("no-store");
        expect(await clicks()).toBe(1);
    });

    it("[FR-8] treats HEAD like GET, so it counts as a click (A-3)", async () => {
        const { app, clicks } = await setup();

        expect((await app.request("/s/aaaaaaa", { method: "HEAD" })).status).toBe(302);
        expect(await clicks()).toBe(1);
    });

    it.each([
        ["an unknown code", "bbbbbbb"],
        ["6 characters", "aaaaaa"],
        ["8 characters", "aaaaaaaa"],
        ["a forbidden 0", "aaaaaa0"],
        ["a forbidden l", "aaaaaal"],
        ["capital letters", "AAAAAAA"],
        ["a broken escape", "%E0%A4%A"],
    ])("[FR-10] returns 404 for %s and counts nothing", async (_name, code) => {
        const { app, clicks } = await setup();

        const response = await app.request(`/s/${code}`);

        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({
            error: { code: "link_not_found", message: "This link does not exist or has expired." },
        });
        expect(await clicks()).toBe(0);
    });

    it("[FR-10] returns the same 404 for an expired code and counts nothing", async () => {
        const { app, clock, clicks } = await setup();
        clock.now = new Date("2027-01-01T09:01:00.000Z");

        const expired = await app.request("/s/aaaaaaa");
        const unknown = await app.request("/s/bbbbbbb");

        expect(expired.status).toBe(404);
        expect(await expired.text()).toBe(await unknown.text());
        expect(await clicks()).toBe(0);
    });

    it("[FR-11] redirects even if the click cannot be saved, and logs the loss", async () => {
        const { app, store, logs } = await setup();
        store.recordClick = () => Promise.reject(new TypeError("private detail"));

        const response = await app.request("/s/aaaaaaa");

        expect(response.status).toBe(302);
        expect(response.headers.get("Location")).toBe("https://example.com/%C3%BC?a=1#top");
        expect(logs()).toEqual([
            {
                time: "2027-01-01T09:00:00.000Z",
                level: "error",
                event: "click_not_saved",
                route: "/s/:code",
                error_type: "TypeError",
            },
            expect.objectContaining({ level: "info", event: "request", status: 302 }),
        ]);
    });

    it("[FR-11] redirects and logs the loss if the link was just deleted", async () => {
        const { app, store, logs } = await setup();
        store.recordClick = () => Promise.resolve("not_found");

        expect((await app.request("/s/aaaaaaa")).status).toBe(302);
        expect(logs()[0]).toMatchObject({ level: "error", event: "click_not_saved" });
    });

    it("[FR-11] returns 500 when the link cannot be looked up", async () => {
        const { app, store } = await setup();
        store.find = () => Promise.reject(new Error("storage is down"));

        const response = await app.request("/s/aaaaaaa");

        expect(response.status).toBe(500);
        expect(response.headers.get("Location")).toBeNull();
    });
});
