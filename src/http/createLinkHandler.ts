import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { createLink, type CreateLinkDependencies } from "../domain/createLink.js";
import { errorResponse, type AppEnv } from "./errors.js";

const MAX_BODY_BYTES = 16 * 1_024;

/** Checks only the shape of the body (FR-5). The values are business rules, checked in `createLink`. */
const bodySchema = z.strictObject({
    long_url: z.unknown().optional(),
    ttl_seconds: z.unknown().optional(),
});

export const limitBody = bodyLimit({
    maxSize: MAX_BODY_BYTES,
    onError: (c: Context<AppEnv>) => errorResponse(c, "body_too_large"),
});

export function handleCreateLink({ baseUrl, ...dependencies }: CreateLinkDependencies & { baseUrl: string }) {
    return async (c: Context<AppEnv>) => {
        const body = bodySchema.safeParse(parseJson(await c.req.text()));
        if (!body.success) return errorResponse(c, "body_invalid");

        const result = await createLink(dependencies, {
            longUrl: body.data.long_url,
            ttlSeconds: body.data.ttl_seconds,
        });
        if (!result.ok) return errorResponse(c, result.reason);

        const { link } = result;
        return c.json(
            {
                code: link.code,
                short_url: `${baseUrl}/s/${link.code}`,
                long_url: link.longUrl,
                created_at: link.createdAt.toISOString(),
                expires_at: link.expiresAt.toISOString(),
            },
            201
        );
    };
}

/** Returns undefined for broken JSON, which the schema then rejects. */
function parseJson(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}
