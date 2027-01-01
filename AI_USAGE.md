# AI usage

**Tool:** Claude Code with Claude Opus 5.6. It drafted the spec and wrote nearly all of the code, tests and documents. I made the decisions below and approved every pull request before it was merged.

**What it was given:** first the brief and my notes on the design. After I approved the spec, it worked from `SPEC.md`, `openapi.yaml`, the rules in `AGENTS.md` and one GitHub issue at a time.

**How its work was checked against the spec:** each issue lists its requirement IDs. Tests were committed before the code they describe. CI fails if a requirement has no passing test, or a test names no known requirement. For each issue, deliberate mistakes were added to the code to see whether the tests caught them.

## What I changed or rejected

| Claude's proposal | What I decided |
|---|---|
| A smaller alphabet with 8-character codes | Exclude only the characters the brief names, with 7 characters |
| Return an error if a click can't be saved | Redirect anyway and log the loss. This changed FR-9, FR-11 and NFR-4 before any code was written |
| Only a manual load test | Also check the median redirect time in CI (NFR-5) |
| 12 assumptions in the spec | Fewer than 10, so related ones were merged |

I also asked whether 7 characters matched real shorteners, and whether clicks should be saved in parallel. Both designs stayed: 7 is a common length, and waiting for the save means that no click is lost without a log line while the app is running.

## What I accepted

- One storage operation that checks a code and saves the link together, instead of looking first and saving later
- Checking expiry on every read, with the cleanup only freeing space
- DynamoDB as the production choice, after comparing it with PostgreSQL and Redis

## Where the AI was wrong

- **The speed limit was too loose.** Claude said the 10 ms limit would catch a search through all links. When measured, that search took 0.9 ms and passed. We changed the spec to 0.5 ms, and the test now catches it.
- **The spec contradicted itself.** Two requirements were marked `planned` but would never have had a test, so CI could never have passed. A `no test` status with a reason was added.
- **The container check failed in CI** after passing locally, because the script was not saved as executable.
- **The first load test measured the tool, not the app.** It reported a p99 of up to 80 ms while the app's own was under 0.1 ms. The script was fixed before the full test.
