import { describe, expect, it } from "vitest";
import { generateCode } from "../codeGenerator.js";

const ALPHABET = "23456789abcdefghijkmnopqrstuvwxyz";

describe("generateCode", () => {
    const codes = Array.from({ length: 10_000 }, () => generateCode());

    it("[FR-6] makes 7 characters from the allowed 33 and never 0, O, I, l or 1", () => {
        for (const code of codes) expect(code).toMatch(/^[2-9a-km-z]{7}$/);
    });

    it("[FR-6] uses every character about equally often", () => {
        const counts = new Map<string, number>();
        for (const char of codes.join("")) counts.set(char, (counts.get(char) ?? 0) + 1);
        const expected = (codes.length * 7) / ALPHABET.length;

        // 20% is about 9 standard deviations here, so a fair generator does not fail by chance.
        expect([...counts.keys()].sort().join("")).toBe(ALPHABET);
        for (const count of counts.values()) expect(Math.abs(count - expected)).toBeLessThan(expected * 0.2);
    });
});
