import type { Link } from "./link.js";
import type { LinkStore } from "./linkStore.js";
import { parseLongUrl, type LongUrlError } from "./longUrl.js";

const DEFAULT_TTL_SECONDS = 86_400;
const MIN_TTL_SECONDS = 60;
const MAX_TTL_SECONDS = 2_592_000;
const MAX_CODE_ATTEMPTS = 5;

export type CreateLinkDependencies = {
    store: LinkStore;
    now: () => Date;
    generateCode: () => string;
};

export type CreateLinkResult =
    | { ok: true; link: Link }
    | { ok: false; reason: LongUrlError | "ttl_invalid" | "code_unavailable" };

/** Takes unchecked input, because these checks are business rules and not HTTP details. */
export async function createLink(
    { store, now, generateCode }: CreateLinkDependencies,
    input: { longUrl: unknown; ttlSeconds: unknown }
): Promise<CreateLinkResult> {
    const url = parseLongUrl(input.longUrl);
    if (!url.ok) return url;

    const ttlSeconds = input.ttlSeconds === undefined ? DEFAULT_TTL_SECONDS : input.ttlSeconds;
    if (!isValidTtl(ttlSeconds)) return { ok: false, reason: "ttl_invalid" };

    const createdAt = now();
    const expiresAt = new Date(createdAt.getTime() + ttlSeconds * 1_000);

    for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt++) {
        const link: Link = {
            code: generateCode(),
            longUrl: url.longUrl,
            createdAt,
            expiresAt,
            clickCount: 0,
            lastAccessedAt: null,
        };
        if ((await store.insertIfAbsent(link)) === "inserted") return { ok: true, link };
    }
    return { ok: false, reason: "code_unavailable" };
}

function isValidTtl(value: unknown): value is number {
    return Number.isInteger(value) && Number(value) >= MIN_TTL_SECONDS && Number(value) <= MAX_TTL_SECONDS;
}
