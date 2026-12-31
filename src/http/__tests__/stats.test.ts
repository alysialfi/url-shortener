import { describe, expect, it } from "vitest";
import { createTestApp } from "./testApp.js";

async function setup() {
    const test = createTestApp();
    await test.app.request("/links", {
        method: "POST",
        body: JSON.stringify({ long_url: "https://example.com/docs", ttl_seconds: 60 }),
    });
    return test;
}

describe("GET /stats/{code}", () => {
    it("[FR-12] returns exactly the documented fields, with no last access before the first click", async () => {
        const { app } = await setup();

        const response = await app.request("/stats/aaaaaaa");

        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({
            long_url: "https://example.com/docs",
            created_at: "2027-01-01T09:00:00.000Z",
            expires_at: "2027-01-01T09:01:00.000Z",
            click_count: 0,
            last_accessed_at: null,
        });
    });

    it("[FR-12] shows the clicks and the time of the last one", async () => {
        const { app, clock } = await setup();
        await app.request("/s/aaaaaaa");
        clock.now = new Date("2027-01-01T09:00:30.000Z");
        await app.request("/s/aaaaaaa");

        const response = await app.request("/stats/aaaaaaa");

        expect(await response.json()).toMatchObject({ click_count: 2, last_accessed_at: "2027-01-01T09:00:30.000Z" });
    });

    it("[FR-12] changes nothing", async () => {
        const { app, store } = await setup();
        const before = await store.find("aaaaaaa");

        await app.request("/stats/aaaaaaa");
        await app.request("/stats/aaaaaaa");

        expect(await store.find("aaaaaaa")).toEqual(before);
    });

    it.each([
        ["an unknown code", "bbbbbbb"],
        ["the wrong length", "aaaaaa"],
        ["a forbidden 0", "aaaaaa0"],
        ["capital letters", "AAAAAAA"],
    ])("[FR-10] returns the redirect's 404 for %s", async (_name, code) => {
        const { app } = await setup();

        const stats = await app.request(`/stats/${code}`);
        const redirect = await app.request(`/s/${code}`);

        expect(stats.status).toBe(404);
        expect(await stats.text()).toBe(await redirect.text());
    });

    it("[FR-10] returns 404 exactly at expires_at, but not 1 ms before", async () => {
        const { app, clock } = await setup();

        clock.now = new Date("2027-01-01T09:00:59.999Z");
        expect((await app.request("/stats/aaaaaaa")).status).toBe(200);

        clock.now = new Date("2027-01-01T09:01:00.000Z");
        expect((await app.request("/stats/aaaaaaa")).status).toBe(404);
    });

    it("[FR-15] returns 500 when storage fails", async () => {
        const { app, store } = await setup();
        store.find = () => Promise.reject(new Error("storage is down"));

        expect((await app.request("/stats/aaaaaaa")).status).toBe(500);
    });
});
