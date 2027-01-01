# URL shortener

Creates short links that expire, redirects them, and counts clicks without keeping IP addresses. The specification came first: [`SPEC.md`](SPEC.md) says what the service must do, and [`openapi.yaml`](openapi.yaml) is the HTTP contract. How AI was used is in [`AI_USAGE.md`](AI_USAGE.md).

## Run it

Needs Node 24 or newer.

```sh
npm ci && npm run build && npm start     # http://localhost:3000
npm run lint && npm run typecheck && npm test && npm run check:traceability
```

Or with Docker. `--init` lets it stop quickly:

```sh
docker build -t url-shortener . && docker run --init --rm -p 3000:3000 url-shortener
```

Open <http://localhost:3000> to create and check links in the browser, or use the API:

```sh
curl localhost:3000/links -d '{"long_url":"https://example.com/docs","ttl_seconds":3600}'
curl -i localhost:3000/s/<code>
curl localhost:3000/stats/<code>
```

`PORT` changes the port, `HOST` the network address to listen on, and `BASE_URL` the address used in short links. `DB_PATH` keeps links in a SQLite file; without it they stay in memory.

## Demo server

This branch, `vps-demo`, runs at <https://url.alysialfi.com>. It is a side project: it is never merged to `main`, which keeps the original scope.

Every push to `vps-demo` runs all checks, then [deploys](.github/workflows/deploy.yml). If the new release does not start, the server goes back to the previous one. To bring in new work from `main`:

```sh
git switch vps-demo && git pull && git merge origin/main && git push
```

[`deploy/`](deploy) holds the server's files: the nginx site with HTTPS and rate limits, the systemd service, its settings, and the deploy script.

## What was built, stubbed and cut

- **Built:** the three endpoints, a web page for them, expiry with cleanup, safe counting under concurrent clicks, and CI that fails if a requirement has no passing test.
- **Stubbed:** storage is in memory behind the `LinkStore` interface, or in one SQLite file for the demo.
- **Left out:** rate limiting, abuse checks, login, custom aliases, monitoring and graceful shutdown. Add the first two before making this public.

## Why in-memory storage is not enough

With several instances, each would have its own links: one created on instance A returns 404 on B, and two instances could give out the same code.

**I would use DynamoDB.** The service looks links up only by code and writes on every click, which suits a key-value store. Conditional writes keep codes unique, and atomic updates count clicks. Its automatic expiry can be [days late](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/TTL.html), which is safe because every read checks expiry. PostgreSQL would also handle the average load, and is the better choice if product wants reports.

## Capacity

- **Storage for 12 months:** 100 million links × 12 × about 500 bytes = **about 600 GB**, before indexes and replicas. Because links expire, live data is only about 2 GB (all lasting 1 day) to 50 GB (all lasting 30 days).
- **10,000 redirects per second is a design target, not a result.** Every redirect is also a write, so a cache alone is not enough:
  1. Run several instances with DynamoDB. The default [40,000 writes/s per table](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ServiceQuotas.html) leaves room.
  2. If lookups are slow or costly, cache the URL and expiry, which never change.
  3. One link can take at most [1,000 writes/s](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html). For a viral link, split its counter across several items.
  4. If product accepts approximate counts, save clicks in batches through a queue.

**Load test** (`npm run load-test`, about 5 minutes): 500 redirects per second for 60 seconds, across 1,000 of 100,000 links.

| Run | Redirected | p99 | Slowest |
|---|---|---|---|
| 1 | 30,000 of 30,000 | 1 ms | 2 ms |
| 2 | 30,000 of 30,000 | 1 ms | 1 ms |
| 3 | 30,000 of 30,000 | 1 ms | 17 ms |
| One link only | 30,000 of 30,000, all counted | 1 ms | 22 ms |

This meets NFR-6 (p99 of at most 10 ms). Measured on an AMD Ryzen 5 5600H laptop with 13 GB of memory and Node 26.13, while CI and the container use Node 24. The tool and the app shared the machine, and storage was in memory, so this says nothing about network or database time.

## Reliability

These are proposed targets, not measurements.

| Indicator | Objective over 30 days |
|---|---|
| Redirect requests without a server error (an expired link's 404 is not an error) | 99.9% |
| Redirects handled within 50 ms on the server, which leaves room for database calls | 99% |

**Page someone** when more than 5% of redirects return a server error for 5 minutes: links can't be looked up, so visitors are stuck. **Don't page** for one failed cleanup, because expired links still return 404.

## Three riskiest assumptions

1. **Click counts disappear when a link expires** (A-2). Product may want final totals.
2. **Visitors are redirected even if their click can't be saved** (A-4), so counts can be too low during a storage failure.
3. **Traffic is 100 million new links a month with 10 clicks each** (A-8). The clicks are a guess, and the capacity plan depends on them.
