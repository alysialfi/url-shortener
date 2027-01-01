import type { Context } from "hono";
import type { AppEnv } from "./errors.js";
import { PAGE_HTML } from "./pageHtml.js";

export const PAGE_ROUTE = "/";

/** Stops the page from contacting any other site (FR-16). Its style and script are fixed text inside the page. */
const CONTENT_SECURITY_POLICY = [
    "default-src 'none'",
    "style-src 'unsafe-inline'",
    "script-src 'unsafe-inline'",
    "connect-src 'self'",
    "img-src data:",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
].join("; ");

export function handlePage(c: Context<AppEnv>) {
    c.header("Content-Security-Policy", CONTENT_SECURITY_POLICY);
    return c.html(PAGE_HTML);
}
