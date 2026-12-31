const MAX_URL_LENGTH = 2_048;

export type LongUrlError = "url_invalid" | "url_too_long" | "url_scheme_not_allowed" | "url_has_credentials";

export type LongUrlResult = { ok: true; longUrl: string } | { ok: false; reason: LongUrlError };

/** Checks a submitted URL in the order set by FR-3 and returns its standard form (FR-2). */
export function parseLongUrl(input: unknown): LongUrlResult {
    if (typeof input !== "string" || input === "") return { ok: false, reason: "url_invalid" };
    if (input.length > MAX_URL_LENGTH) return { ok: false, reason: "url_too_long" };

    const url = URL.parse(input);
    if (!url) return { ok: false, reason: "url_invalid" };
    if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, reason: "url_scheme_not_allowed" };
    if (url.username || url.password) return { ok: false, reason: "url_has_credentials" };
    // Special characters become longer in standard form: one Chinese character turns into nine.
    if (url.href.length > MAX_URL_LENGTH) return { ok: false, reason: "url_too_long" };

    return { ok: true, longUrl: url.href };
}
