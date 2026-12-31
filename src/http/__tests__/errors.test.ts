import { describe, expect, it } from "vitest";
import { createTestApp } from "./testApp.js";

describe("errors", () => {
    it.each([
        ["GET", "/"],
        ["GET", "/nothing-here"],
        ["DELETE", "/nothing-here"],
    ])("[FR-15] answers %s %s with 404 route_not_found", async (method, path) => {
        const { app } = createTestApp();

        const response = await app.request(path, { method });

        expect(response.status).toBe(404);
        expect(response.headers.get("Content-Type")).toContain("application/json");
        expect(await response.json()).toEqual({
            error: { code: "route_not_found", message: "This path or method does not exist." },
        });
    });

    it("[FR-15] answers a known path with an unknown method with 404 route_not_found", async () => {
        const { app } = createTestApp();

        const response = await app.request("/boom", { method: "POST" });

        expect(response.status).toBe(404);
        expect(await response.json()).toMatchObject({ error: { code: "route_not_found" } });
    });

    it("[FR-15] never repeats the caller's input", async () => {
        const { app } = createTestApp();

        const response = await app.request("/repeat-me?token=repeat-me-too");

        expect(await response.text()).not.toContain("repeat-me");
    });

    it("[FR-15] hides the details of an unexpected failure", async () => {
        const { app } = createTestApp();

        const response = await app.request("/boom");

        expect(response.status).toBe(500);
        expect(await response.json()).toEqual({
            error: { code: "internal_error", message: "Something went wrong. Please try again later." },
        });
    });
});
