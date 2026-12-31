import type { Context } from "hono";

/** Every error the API can return. The text is fixed, so it can never repeat a caller's input (FR-15). */
const ERRORS = {
    body_invalid: { status: 400, message: "Send a JSON object with long_url and, optionally, ttl_seconds." },
    url_invalid: { status: 400, message: "long_url must be a full web address." },
    url_too_long: { status: 400, message: "long_url must be at most 2,048 characters, after special ones are encoded." },
    url_scheme_not_allowed: { status: 400, message: "long_url must start with http:// or https://." },
    url_has_credentials: { status: 400, message: "long_url must not contain a username or password." },
    ttl_invalid: { status: 400, message: "ttl_seconds must be a whole number from 60 to 2592000." },
    route_not_found: { status: 404, message: "This path or method does not exist." },
    link_not_found: { status: 404, message: "This link does not exist or has expired." },
    body_too_large: { status: 413, message: "The request body must be at most 16 KiB." },
    internal_error: { status: 500, message: "Something went wrong. Please try again later." },
    code_unavailable: { status: 503, message: "No short code is free right now. Please try again." },
} as const;

export type ErrorCode = keyof typeof ERRORS;

export type AppEnv = { Variables: { errorCode?: ErrorCode } };

export function errorResponse(c: Context<AppEnv>, code: ErrorCode) {
    const { status, message } = ERRORS[code];
    c.set("errorCode", code);
    return c.json({ error: { code, message } }, status);
}
