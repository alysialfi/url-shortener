import { serve, type ServerType } from "@hono/node-server";
import type { AddressInfo } from "node:net";
import type { LinkStore } from "../../domain/linkStore.js";
import { createTestApp } from "./testApp.js";

type Scenario = {
    /** The path and method as written in openapi.yaml. */
    path: string;
    method: "get" | "post";
    status: number;
    url: string;
    body?: string;
    /** The code the generator gives next. `aaaaaaa` is already taken. */
    nextCode?: string;
    breakStore?: (store: LinkStore) => void;
};

/** Private values in a request. The first group must reach neither logs nor storage. */
export const PRIVATE_HEADERS = {
    "X-Forwarded-For": "203.0.113.77",
    "X-Real-IP": "203.0.113.78",
    Forwarded: "for=203.0.113.79",
    "User-Agent": "header-agent",
    Referer: "https://header-referer.example/",
    Cookie: "session=header-cookie",
};
const PRIVATE_URL = "https://example.com/url-path?email=url-query";

const fail = () => Promise.reject(new Error("error-detail"));
const validBody = JSON.stringify({ long_url: PRIVATE_URL });

/** One request for every status code that openapi.yaml documents. contract.test.ts checks that none is missing. */
export const scenarios: Scenario[] = [
    { path: "/", method: "get", status: 200, url: "/" },
    { path: "/links", method: "post", status: 201, url: "/links", body: validBody },
    { path: "/links", method: "post", status: 400, url: "/links", body: '{"long_url":"ftp://url-path.example"}' },
    { path: "/links", method: "post", status: 413, url: "/links", body: validBody.padEnd(16_385, " ") },
    {
        path: "/links",
        method: "post",
        status: 500,
        url: "/links",
        body: validBody,
        breakStore: (store) => (store.insertIfAbsent = fail),
    },
    { path: "/links", method: "post", status: 503, url: "/links", body: validBody, nextCode: "aaaaaaa" },
    { path: "/s/{code}", method: "get", status: 302, url: "/s/aaaaaaa" },
    {
        path: "/s/{code}",
        method: "get",
        status: 302,
        url: "/s/aaaaaaa",
        breakStore: (store) => (store.recordClick = fail),
    },
    { path: "/s/{code}", method: "get", status: 404, url: "/s/ccccccc?email=url-query" },
    { path: "/s/{code}", method: "get", status: 500, url: "/s/aaaaaaa", breakStore: (store) => (store.find = fail) },
    { path: "/stats/{code}", method: "get", status: 200, url: "/stats/aaaaaaa" },
    { path: "/stats/{code}", method: "get", status: 404, url: "/stats/ccccccc" },
    {
        path: "/stats/{code}",
        method: "get",
        status: 500,
        url: "/stats/aaaaaaa",
        breakStore: (store) => (store.find = fail),
    },
];

/** Runs a scenario against a real server, with private headers, and returns what came back and what was kept. */
export async function runScenario(scenario: Scenario) {
    let nextCode = "aaaaaaa";
    const test = createTestApp({ generateCode: () => nextCode });
    await test.app.request("/links", { method: "POST", body: validBody });
    nextCode = scenario.nextCode ?? "bbbbbbb";
    test.lines.length = 0;

    const sentToStore = recordCalls(test.store);
    scenario.breakStore?.(test.store);

    const server = await listen(test.app.fetch);
    try {
        const response = await fetch(`http://127.0.0.1:${String((server.address() as AddressInfo).port)}${scenario.url}`, {
            method: scenario.method.toUpperCase(),
            headers: PRIVATE_HEADERS,
            redirect: "manual",
            ...(scenario.body !== undefined && { body: scenario.body }),
        });
        return { response, body: await response.text(), logLines: test.lines, sentToStore };
    } finally {
        server.close();
    }
}

function listen(fetchHandler: Parameters<typeof serve>[0]["fetch"]): Promise<ServerType> {
    return new Promise((resolve) => {
        const server = serve({ fetch: fetchHandler, port: 0, hostname: "127.0.0.1" }, () => {
            resolve(server);
        });
    });
}

/** Keeps every value passed to storage, so a test can look for private data in it. */
function recordCalls(store: LinkStore): unknown[] {
    const calls: unknown[] = [];
    const insertIfAbsent = store.insertIfAbsent.bind(store);
    const find = store.find.bind(store);
    const recordClick = store.recordClick.bind(store);
    store.insertIfAbsent = (...args) => (calls.push(...args), insertIfAbsent(...args));
    store.find = (...args) => (calls.push(...args), find(...args));
    store.recordClick = (...args) => (calls.push(...args), recordClick(...args));
    return calls;
}
