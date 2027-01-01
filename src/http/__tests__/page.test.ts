import { JSDOM } from "jsdom";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "./testApp.js";

/** Opens the page in a simulated browser whose requests go to a test app. */
async function openPage() {
    const test = createTestApp();
    const requests: { path: unknown; body: unknown }[] = [];
    const html = await (await test.app.request("/")).text();
    const { window } = new JSDOM(html, {
        url: "https://sho.rt/",
        runScripts: "dangerously",
        beforeParse(window) {
            window.fetch = async (path, init) => {
                const body = init?.body as string | undefined;
                requests.push({ path, body: body === undefined ? undefined : JSON.parse(body) });
                return test.app.request(path, init);
            };
        },
    });
    const element = (id: string) => {
        const found = window.document.getElementById(id);
        if (!found) throw new Error(`#${id} is not on the page`);
        return found;
    };
    const submit = (formId: string, values: Record<string, string>) => {
        for (const [id, value] of Object.entries(values)) (element(id) as HTMLInputElement).value = value;
        element(formId).dispatchEvent(new window.Event("submit", { cancelable: true, bubbles: true }));
    };
    const text = (id: string) => element(id).textContent;
    const shown = (id: string) => vi.waitFor(() => { expect(element(id).hidden).toBe(false); }, { interval: 1 });
    return { ...test, requests, element, submit, text, shown };
}

describe("web page", () => {
    it("[FR-16] is HTML that the browser may not load anything else for", async () => {
        const { app } = createTestApp();

        const response = await app.request("/");

        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toContain("text/html");
        expect(response.headers.get("Content-Security-Policy")).toBe(
            "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; " +
                "img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
        );
        expect(await response.text()).not.toMatch(/(src|href)="(https?:)?\/\//);
    });

    it("[FR-17] creates a link that lasts 1 day unless the visitor chooses otherwise", async () => {
        const page = await openPage();

        page.submit("create", { "long-url": " https://example.com/docs " });
        await page.shown("created");

        expect(page.requests).toEqual([
            { path: "/links", body: { long_url: "https://example.com/docs", ttl_seconds: 86_400 } },
        ]);
        expect(page.text("short-url")).toBe("https://sho.rt/s/aaaaaaa");
        expect(page.element("short-url").getAttribute("href")).toBe("https://sho.rt/s/aaaaaaa");
        expect([...page.element("code-characters").children].map((child) => child.textContent)).toEqual(Array(7).fill("a"));
        expect(page.text("created-expiry")).toContain("2027");
    });

    it("[FR-17] labels the new link as JSON, because some firewalls block plain text", async () => {
        const page = await openPage();
        const request = vi.spyOn(page.app, "request");

        page.submit("create", { "long-url": "https://example.com/" });
        await page.shown("created");

        expect(new Headers(request.mock.calls[0]?.[1]?.headers).get("Content-Type")).toBe("application/json");
    });

    it.each(["3600", "86400", "604800", "2592000"])("[FR-17] offers a lifetime of %s seconds", async (seconds) => {
        const page = await openPage();

        page.submit("create", { "long-url": "https://example.com/", lifetime: seconds });
        await page.shown("created");

        expect(page.requests[0]?.body).toMatchObject({ ttl_seconds: Number(seconds) });
    });

    it.each(["aaaaaaa", " https://sho.rt/s/aaaaaaa "])("[FR-17] shows the clicks for %j", async (input) => {
        const page = await openPage();
        await page.app.request("/links", { method: "POST", body: '{"long_url":"https://example.com/docs"}' });
        await page.app.request("/s/aaaaaaa");
        await page.app.request("/s/aaaaaaa");

        page.submit("check", { code: input });
        await page.shown("stats");

        expect(page.text("click-count")).toBe("2");
        expect(page.text("last-click")).toContain("2027");
        expect(page.text("stats-long-url")).toBe("https://example.com/docs");
        expect(page.text("stats-expiry")).toContain("2027");
    });

    it("[FR-17] says when a link has no clicks yet", async () => {
        const page = await openPage();
        await page.app.request("/links", { method: "POST", body: '{"long_url":"https://example.com/docs"}' });

        page.submit("check", { code: "aaaaaaa" });
        await page.shown("stats");

        expect(page.text("click-count")).toBe("0");
        expect(page.text("last-click")).toBe("Not opened yet");
    });

    it("[FR-17] does not correct capital letters in a code", async () => {
        const page = await openPage();
        await page.app.request("/links", { method: "POST", body: '{"long_url":"https://example.com/docs"}' });

        page.submit("check", { code: "AAAAAAA" });
        await page.shown("check-error");

        expect(page.requests).toEqual([{ path: "/stats/AAAAAAA", body: undefined }]);
        expect(page.text("check-error")).toContain("lowercase");
    });

    it.each([
        ["an address without https://", "example.com", "https://"],
        ["an ftp address", "ftp://example.com", "https://"],
        ["an address with a password", "https://me:secret@example.com", "password"],
        ["an address that is too long", "https://example.com/".padEnd(2_049, "a"), "2,048"],
    ])("[FR-17] explains how to fix %s", async (_name, longUrl, advice) => {
        const page = await openPage();

        page.submit("create", { "long-url": longUrl });
        await page.shown("create-error");

        expect(page.text("create-error")).toContain(advice);
        expect(page.element("created").hidden).toBe(true);
    });

    it("[FR-17] hides the earlier link when the next one fails", async () => {
        const page = await openPage();
        page.submit("create", { "long-url": "https://example.com/" });
        await page.shown("created");

        page.submit("create", { "long-url": "nonsense" });
        await page.shown("create-error");

        expect(page.element("created").hidden).toBe(true);
    });

    it("[FR-17] says to try again when the service can't be reached", async () => {
        const page = await openPage();
        page.app.request = () => Promise.reject(new TypeError("offline"));

        page.submit("check", { code: "aaaaaaa" });
        await page.shown("check-error");

        expect(page.text("check-error")).toContain("Try again");
    });
});
