import { describe, expect, it } from "vitest";
import { createTestApp } from "./testApp.js";

const URL_OK = "https://example.com/docs";

function post(app: ReturnType<typeof createTestApp>["app"], body: unknown, headers: Record<string, string> = {}) {
    return app.request("/links", {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
    });
}

/** A valid request padded with spaces, which JSON ignores. */
function bodyOfSize(bytes: number): string {
    return JSON.stringify({ long_url: URL_OK }).padEnd(bytes, " ");
}

describe("POST /links", () => {
    it("[FR-1] returns 201 with exactly the documented fields", async () => {
        const { app } = createTestApp();

        const response = await post(app, { long_url: "https://example.com/ü", ttl_seconds: 60 });

        expect(response.status).toBe(201);
        expect(await response.json()).toEqual({
            code: "aaaaaaa",
            short_url: "https://sho.rt/s/aaaaaaa",
            long_url: "https://example.com/%C3%BC",
            created_at: "2027-01-01T09:00:00.000Z",
            expires_at: "2027-01-01T09:01:00.000Z",
        });
    });

    it("[FR-1] ignores the Host header when it builds the short URL", async () => {
        const { app } = createTestApp();

        const response = await post(app, { long_url: URL_OK }, { Host: "evil.example" });

        expect(await response.json()).toMatchObject({ short_url: "https://sho.rt/s/aaaaaaa" });
    });

    it.each([
        [{}, "url_invalid"],
        [{ long_url: "javascript:alert(1)" }, "url_scheme_not_allowed"],
        [{ long_url: "https://user:pw@example.com/" }, "url_has_credentials"],
        [{ long_url: URL_OK.padEnd(2_049, "a") }, "url_too_long"],
    ])("[FR-3] returns 400 for an invalid URL (%#: %s)", async (body, code) => {
        const { app } = createTestApp();

        const response = await post(app, body);

        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ error: { code } });
    });

    it.each([59, 2_592_001, "60", null])("[FR-4] returns 400 for ttl_seconds %j", async (ttl) => {
        const { app } = createTestApp();

        const response = await post(app, { long_url: URL_OK, ttl_seconds: ttl });

        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ error: { code: "ttl_invalid" } });
    });

    it.each([
        ["an empty body", ""],
        ["broken JSON", '{"long_url":'],
        ["an array", "[]"],
        ["a string", '"https://example.com"'],
        ["null", "null"],
        ["an unknown field", JSON.stringify({ long_url: URL_OK, alias: "promo" })],
        ["a field named __proto__", `{"long_url":"${URL_OK}","__proto__":{}}`],
        ["an unknown field and a bad URL (the body is checked first)", '{"long_url":"x","alias":1}'],
    ])("[FR-5] returns 400 body_invalid for %s", async (_name, body) => {
        const { app } = createTestApp();

        const response = await post(app, body);

        expect(response.status).toBe(400);
        expect(await response.json()).toMatchObject({ error: { code: "body_invalid" } });
    });

    it("[FR-5] accepts a 16 KiB body and refuses one byte more", async () => {
        const { app } = createTestApp();

        const accepted = await post(app, bodyOfSize(16_384));
        const refused = await post(app, bodyOfSize(16_385));

        expect(accepted.status).toBe(201);
        expect(refused.status).toBe(413);
        expect(await refused.json()).toMatchObject({ error: { code: "body_too_large" } });
    });

    it.each(["text/plain", "application/x-www-form-urlencoded"])("[FR-5] ignores Content-Type %s", async (type) => {
        const { app } = createTestApp();

        expect((await post(app, { long_url: URL_OK }, { "Content-Type": type })).status).toBe(201);
    });

    it("[FR-7] returns 503 when no code is free", async () => {
        const { app } = createTestApp({ generateCode: () => "aaaaaaa" });
        await post(app, { long_url: URL_OK });

        const response = await post(app, { long_url: URL_OK });

        expect(response.status).toBe(503);
        expect(await response.json()).toMatchObject({ error: { code: "code_unavailable" } });
    });

    it("[FR-15] returns 500 when storage fails", async () => {
        const failing = () => Promise.reject(new Error("storage is down"));
        const { app } = createTestApp({ store: { insertIfAbsent: failing, find: failing } });

        const response = await post(app, { long_url: URL_OK });

        expect(response.status).toBe(500);
        expect(await response.json()).toMatchObject({ error: { code: "internal_error" } });
    });
});
