import { randomInt } from "node:crypto";

/** Lowercase letters and digits without the look-alikes 0, O, I, l and 1. */
const ALPHABET = "23456789abcdefghijkmnopqrstuvwxyz";
const CODE_LENGTH = 7;

export function generateCode(): string {
    return Array.from({ length: CODE_LENGTH }, () => ALPHABET.charAt(randomInt(ALPHABET.length))).join("");
}
