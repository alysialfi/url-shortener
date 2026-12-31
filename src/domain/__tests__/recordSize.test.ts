import { expect, it } from "vitest";
import type { Link } from "../link.js";

it("[NFR-7] a link with a 300-character URL takes at most 500 bytes as JSON", () => {
    const link: Link = {
        code: "k7m2xq9",
        longUrl: "https://example.com/".padEnd(300, "a"),
        createdAt: new Date("2027-01-01T09:00:00.000Z"),
        expiresAt: new Date("2027-01-31T09:00:00.000Z"),
        clickCount: 1_000_000,
        lastAccessedAt: new Date("2027-01-30T09:00:00.000Z"),
    };

    expect(Buffer.byteLength(JSON.stringify(link))).toBeLessThanOrEqual(500);
});
