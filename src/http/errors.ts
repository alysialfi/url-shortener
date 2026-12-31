import type { Context } from "hono";

/** Every error the API can return. The text is fixed, so it can never repeat a caller's input (FR-15). */
const ERRORS = {
    route_not_found: { status: 404, message: "This path or method does not exist." },
    internal_error: { status: 500, message: "Something went wrong. Please try again later." },
} as const;

export type ErrorCode = keyof typeof ERRORS;

export type AppEnv = { Variables: { errorCode?: ErrorCode } };

export function errorResponse(c: Context<AppEnv>, code: ErrorCode) {
    const { status, message } = ERRORS[code];
    c.set("errorCode", code);
    return c.json({ error: { code, message } }, status);
}
