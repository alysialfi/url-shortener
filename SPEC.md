# URL Shortener Specification

Status: approved 2026-12-31. HTTP contract: [`openapi.yaml`](openapi.yaml).

## 1. Purpose and scope

The service turns a long URL into a short code that is easy to read out over the phone, redirects anyone who opens it, and counts the clicks. It is for a product team that shares short-lived links.

**Non-goals:** custom aliases; accounts and authentication; editing or deleting links; analytics beyond a click count (referrer, browser, location, unique visitors); destination safety checks; rate limiting in the app; a user interface beyond one page (FR-16); hosting or a database for full traffic.

**Terms**

- **Link:** the stored record of one code and its long URL.
- **Expired:** `now >= expires_at`; before that, **active**.
- **Click:** a request to `/s/{code}` answered with a 302.
- **Sweep:** the background job that deletes expired links.

## 2. Assumptions and open questions

| # | Ambiguity | Assumption | Question for product |
|---|---|---|---|
| A-1 | How long do links last? | 1 day by default; callers can choose 60 seconds to 30 days. Clicks do not extend it | Must any link last longer, or stay alive while popular? |
| A-2 | Who can read stats, and until when? | Anyone with the code, until expiry. **The count is then lost** | Is the count sensitive? Do you need final counts? |
| A-3 | What is a click? | Every 302, including repeats, bots, link previews and `HEAD` requests | Is a total enough, or do you need unique people? |
| A-4 | What if a click can't be saved? | **We still redirect, and the count misses that click.** We log the loss, but not which link | Is a working link more important than an exact count? |
| A-5 | What is "easy to read out loud"? | 7 lowercase letters and digits, without `0 O I l 1`. Capitals return 404; sound-alikes such as `b` and `d` remain. 7 is the shortest length with under 1% collisions at 100 million active links. Codes can be guessed, so **links are not private** | Do callers type capitals? Are longer codes without sound-alikes better? |
| A-6 | Same URL submitted twice? | Two separate links | Should duplicates share a code? |
| A-7 | Which URLs are accepted? | `http` and `https`, up to 2,048 characters, no username or password | Do you need other schemes, such as `mailto:`? |
| A-8 | What is "real traffic"? | **100 million new links a month, 10 clicks each** | What are your real average and peak? |
| A-9 | Does the IP rule cover logs as well as storage? | Yes, and all request headers. **We can't trace who created a harmful link** | Does Security need to investigate abuse? |

## 3. Functional requirements

Times are UTC. Each request reads the clock once, as `now`.

**Create**

- **FR-1** WHEN `POST /links` receives a valid request THE SYSTEM SHALL store a new link, even for a repeated URL, and return 201 with exactly `code`, `short_url`, `long_url`, `created_at` and `expires_at`. `short_url` is the configured base URL plus `/s/{code}`, never the request's `Host`.
- **FR-2** WHEN a `long_url` is accepted THE SYSTEM SHALL store and return its WHATWG URL Standard form, which is safe in a `Location` header: `https://example.com/ü` becomes `https://example.com/%C3%BC`.
- **FR-3** WHEN `long_url` fails a check THE SYSTEM SHALL store nothing and return 400 with the code of the first failure:
  1. missing, not a string, or empty: `url_invalid`
  2. over 2,048 characters as submitted: `url_too_long`
  3. not an absolute URL: `url_invalid`
  4. scheme not `http` or `https`: `url_scheme_not_allowed`
  5. has a username or password: `url_has_credentials`
  6. over 2,048 characters in standard form: `url_too_long`
- **FR-4** WHEN `ttl_seconds` is absent THE SYSTEM SHALL use 86,400. WHEN it is anything but an integer from 60 to 2,592,000 inclusive (`null` included) THE SYSTEM SHALL store nothing and return 400 `ttl_invalid`.
- **FR-5** WHEN the body is over 16 KiB THE SYSTEM SHALL return 413 `body_too_large`. WHEN it is not a JSON object, or has a field other than `long_url` and `ttl_seconds`, THE SYSTEM SHALL return 400 `body_invalid`. `Content-Type` is ignored. Check order: FR-5, FR-3, FR-4.

**Codes**

- **FR-6** WHEN a code is generated THE SYSTEM SHALL pick 7 characters, independently and with equal probability, from `23456789abcdefghijkmnopqrstuvwxyz`, using a cryptographically secure random source.
- **FR-7** WHEN a generated code is already stored, even for an expired link, THE SYSTEM SHALL leave that link unchanged and try a new code. After 5 taken codes in total it SHALL store nothing and return 503 `code_unavailable`. WHEN two requests race for one code, exactly one SHALL get it.

**Redirect and stats**

- **FR-8** WHEN `GET /s/{code}` receives an active link's code THE SYSTEM SHALL return 302 with the stored URL in `Location`, and `Cache-Control: no-store` so that repeat clicks reach the service.
- **FR-9** WHEN a click happens THE SYSTEM SHALL try once to save it before sending the 302: add 1 to `click_count`, and set `last_accessed_at` to the later of its current value and `now`.
- **FR-10** WHEN `/s/{code}` or `/stats/{code}` receives a code that is unknown, expired, or impossible under FR-6 (wrong length, forbidden character, capital letter) THE SYSTEM SHALL count nothing and return the same 404 `link_not_found` body. Codes are never corrected.
- **FR-11** WHEN a click can't be saved, because storage fails or the link was just deleted, THE SYSTEM SHALL still return the FR-8 response and log `click_not_saved` at level `error`. WHEN looking up the link fails THE SYSTEM SHALL return 500, as there is no URL to redirect to.
- **FR-12** WHEN `GET /stats/{code}` receives an active link's code THE SYSTEM SHALL change nothing and return 200 with exactly `long_url`, `created_at`, `expires_at`, `click_count` and `last_accessed_at` (`null` before the first click).

**Expiry and errors**

- **FR-13** WHEN a link is created THE SYSTEM SHALL set `expires_at` to `created_at` plus the TTL and never change it. The link is active 1 ms before `expires_at` and expired exactly at it.
- **FR-14** WHEN 60 seconds have passed since the last sweep started THE SYSTEM SHALL start a new one, deleting every expired link and no active link. WHEN a sweep fails THE SYSTEM SHALL log it, keep serving requests, and run the next sweep as usual.
- **FR-15** WHEN a request fails THE SYSTEM SHALL return `{"error": {"code", "message"}}`, where `message` is fixed text per code and never repeats input or internal details. An unknown path or method returns 404 `route_not_found`; an unexpected failure returns 500 `internal_error`.

**Web page**

- **FR-16** WHEN `GET /` is requested THE SYSTEM SHALL return 200 with one HTML page that loads nothing from other sites, so visitors' IP addresses reach only this service. Its `Content-Security-Policy` enforces this.
- **FR-17** WHEN a visitor submits a long URL and a lifetime (1 hour, 1 day, 7 days or 30 days; 1 day by default) THE PAGE SHALL create the link through `POST /links` and show its short URL, its code one character at a time, and its expiry. WHEN a visitor submits a code or a short URL THE PAGE SHALL show the click count, last click, long URL and expiry from `GET /stats/{code}`, without correcting the code. WHEN a request fails THE PAGE SHALL say what to do about it, and show no earlier result.

*Cleanup trade-off (hybrid):* checking expiry on every read keeps answers correct but never frees space for unopened links. A sweep alone would serve expired links between runs. With both, a late sweep costs only storage.

## 4. Non-functional requirements

- **NFR-1 Private storage.** A stored link SHALL contain only the six `Link` fields (section 5). IP addresses and request headers SHALL never reach business logic or storage. *Limit:* personal data inside a `long_url` stays until the sweep after expiry.
- **NFR-2 Private logs.** Logs SHALL be JSON lines with only `time`, `level`, `event`, `method`, `route` (the pattern, such as `/s/:code`), `status`, `duration_micros`, `reason` (the API error code), `error_type` and `deleted_count`. They SHALL never contain an IP address, header, long URL, short code, raw path, body or raw error message.
- **NFR-3 Timing.** Every response the application produces SHALL carry `X-Processing-Time-Micros`: whole microseconds on a monotonic clock, from when the application starts handling the request until its response is ready to send. Network time is excluded. *Limit:* malformed requests rejected by the HTTP server before the application runs do not carry it.
- **NFR-4 Concurrency.** After at least 100 concurrent redirects to one link, `click_count` SHALL equal the number of 302 responses if storage reported no failures. Otherwise it can be lower, by at most the number of `click_not_saved` events.
- **NFR-5 Speed in CI.** With 100,000 stored links, the median of 1,000 redirects, each to a different link, SHALL be at most 0.5 ms. This is low enough to catch a search through every link, and high enough for slower CI machines.
- **NFR-6 Speed under load.** One instance SHALL serve 500 redirects per second for 60 seconds, across 1,000 of 100,000 stored links, with p99 at most 10 ms and no errors. *Derivation:* A-8 averages about 39 creates and 390 redirects per second, rounded up to 500; peaks are not covered. 10 ms is a starting guess for in-memory storage.
- **NFR-7 Storage growth.** A link with a 300-character URL (our guess at the average) SHALL take at most 500 bytes as JSON. At A-8's rate, that adds about 50 GB a month before deletions.
- **NFR-8 Replaceable storage.** Business logic SHALL depend only on `LinkStore` and import no storage or HTTP code. Every `LinkStore` SHALL pass the same test suite, so changing the storage engine requires no change to business logic.
- **NFR-9 Quality gates.** CI SHALL fail on any lint warning, strict-mode type error, `any`, function above cyclomatic complexity 10, failing test, traceability gap, or container image that runs as root.
- **NFR-10 Contract.** Running-service responses SHALL match `openapi.yaml` for every documented status code.
- **NFR-11 Links survive restarts.** WHEN `DB_PATH` is set THE SYSTEM SHALL keep links in that SQLite file, so they are still there after a restart. Otherwise links stay in memory. *Limit:* one instance only.

## 5. Interface contracts

**HTTP:** `openapi.yaml`. **Storage:** business logic owns this interface; the implementation is passed in at startup.

```ts
type Link = {
    code: string;
    longUrl: string;
    createdAt: Date;
    expiresAt: Date;
    clickCount: number;
    lastAccessedAt: Date | null;
};

interface LinkStore {
    insertIfAbsent(link: Link): Promise<"inserted" | "code_taken">;
    find(code: string): Promise<Link | null>;
    recordClick(code: string, now: Date): Promise<"recorded" | "not_found">;
    deleteExpired(now: Date): Promise<number>;
}
```

| Operation | Guarantee |
|---|---|
| `insertIfAbsent` | Checks and inserts in one atomic step |
| `find` | Returns expired links too; business logic decides expiry. Changing the result does not change the stored link |
| `recordClick` | Applies FR-9 in one atomic step. Does not check expiry |
| `deleteExpired` | Deletes links with `expiresAt <= now` and returns how many. Safe alongside every other operation |

`code_taken` and `not_found` are normal results. Any other failure rejects the promise. Business logic does not retry it, and the request returns 500, except when saving a click (FR-11).

## 6. Traceability matrix

`domain/expiry` means `src/domain/__tests__/expiry.test.ts`. Test names start with the requirement ID: `[FR-13] is expired exactly at expires_at`.

Status is `planned` until the PR that adds the test makes it `tested`; `no test` rows say why. CI fails on a `planned` row, a `tested` row whose files lack a passing test for it, a `no test` row without a reason, or a test that names no known requirement.

| Requirement | Verified by | Status |
|---|---|---|
| FR-1 | `domain/createLink`, `http/createLink` | tested |
| FR-2 | `domain/createLink` | tested |
| FR-3 | `domain/createLink`, `http/createLink` | tested |
| FR-4 | `domain/createLink`, `http/createLink` | tested |
| FR-5 | `http/createLink` | tested |
| FR-6 | `domain/codeGenerator` | tested |
| FR-7 | `domain/createLink`, `storage/linkStoreContract` | tested |
| FR-8 | `http/redirect` | tested |
| FR-9 | `domain/followLink`, `storage/linkStoreContract` | tested |
| FR-10 | `http/redirect`, `http/stats` | tested |
| FR-11 | `domain/followLink`, `http/redirect` | tested |
| FR-12 | `http/stats` | tested |
| FR-13 | `domain/expiry` | tested |
| FR-14 | `domain/sweep`, `storage/linkStoreContract`, `logging/sweepLog` | tested |
| FR-15 | `http/errors` | tested |
| FR-16 | `http/page` | tested |
| FR-17 | `http/page` | tested |
| NFR-1 | `http/privacy` | tested |
| NFR-2 | `http/privacy` | tested |
| NFR-3 | `http/timingHeader` | tested |
| NFR-4 | `http/concurrency`, which also proves that a deliberately broken store fails | tested |
| NFR-5 | `http/performance` | tested |
| NFR-6 | CI machines vary too much; measured by hand and reported in the README | no test |
| NFR-7 | `domain/recordSize` | tested |
| NFR-8 | `storage/linkStoreContract`, `tooling/lintRules` | tested |
| NFR-9 | `tooling/lintRules`, `tooling/traceability`, plus the CI workflow itself | tested |
| NFR-10 | `http/contract` | tested |
| NFR-11 | `storage/sqliteLinkStore` | tested |

## 7. Change log

Changes after approval go here, in the same PR as the code they affect.

| Date | Requirement | Change | Why |
|---|---|---|---|
| 2026-12-31 | NFR-8, NFR-9 | Both are now also verified by `tooling/lintRules`; NFR-9 was `no test` | CI running the linter does not prove that the rules catch bad code, so tests now give the linter bad code |
| 2027-01-01 | NFR-5 | Median limit lowered from 10 ms to 0.5 ms | Measured: 0.04 ms locally and 0.08 ms in CI. Searching all 100,000 links took 0.9 ms, so the old limit would have missed it |
| 2027-01-01 | FR-16, FR-17 | Added one web page; a user interface was a non-goal | People can create and check links without using the API directly |
| 2027-01-01 | NFR-11 | Added SQLite storage and a small public demo, on the `vps-demo` branch only | The demo must keep its links. DynamoDB is still the plan for full traffic |
