import { Ajv2020 } from "ajv/dist/2020.js";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { runScenario, scenarios } from "./scenarios.js";
import { createTestApp } from "./testApp.js";

type Schema = Record<string, unknown>;
type Ref = { $ref?: string };
type HeaderSpec = Ref & { required?: boolean; schema: Schema };
type ResponseSpec = Ref & { headers: Record<string, HeaderSpec>; content?: Record<string, { schema: Schema }> };
type Operation = {
    requestBody?: { content: Record<string, { schema: Schema }> };
    responses: Record<string, ResponseSpec>;
};
type OpenApi = { paths: Record<string, Record<string, Operation>>; components: Record<string, Schema> };

const openApi = parse(readFileSync("openapi.yaml", "utf8")) as OpenApi;

const formats = { uri: (value: string) => URL.canParse(value), "date-time": (value: string) => !isNaN(Date.parse(value)) };
const bodyAjv = new Ajv2020({ strict: false, allErrors: true, formats });
// Header values are always text, so "250" has to count as an integer.
const headerAjv = new Ajv2020({ strict: false, coerceTypes: true, formats });

/** Adding `components` lets references such as `#/components/schemas/Code` be found. */
function errorsIn(ajv: Ajv2020, schema: Schema | undefined, value: unknown) {
    if (!schema) return ["not documented"];
    const validate = ajv.compile({
        type: "object",
        properties: { value: schema },
        required: ["value"],
        components: openApi.components,
    });
    validate({ value });
    return validate.errors ?? [];
}

function resolve<T extends Ref>(node: T): T {
    if (!node.$ref) return node;
    const [group = "", name = ""] = node.$ref.replace("#/components/", "").split("/");
    return openApi.components[group]?.[name] as T;
}

function operation(path: string, method: string): Operation {
    const found = openApi.paths[path]?.[method];
    if (!found) throw new Error(`${method} ${path} is not in openapi.yaml`);
    return found;
}

describe("API contract", () => {
    it("[NFR-10] documents exactly the routes that the app has", () => {
        const { app } = createTestApp();
        const appRoutes = app.routes
            .filter(({ path }) => path !== "/*" && path !== "/boom")
            .map(({ method, path }) => `${method} ${path.replace(/:(\w+)/g, "{$1}")}`);
        const documented = Object.entries(openApi.paths).flatMap(([path, methods]) =>
            Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`)
        );

        expect([...new Set(appRoutes)].sort()).toEqual(documented.sort());
    });

    it("[NFR-10] has a scenario for every documented status", () => {
        const documented = Object.entries(openApi.paths).flatMap(([path, methods]) =>
            Object.entries(methods).flatMap(([method, { responses }]) =>
                Object.keys(responses).map((status) => `${method} ${path} ${status}`)
            )
        );
        const covered = scenarios.map(({ method, path, status }) => `${method} ${path} ${String(status)}`);

        expect([...new Set(covered)].sort()).toEqual(documented.sort());
    });

    it.each(scenarios)("[NFR-10] $method $path returns $status as documented", async (scenario) => {
        const { response, body } = await runScenario(scenario);

        expect(response.status).toBe(scenario.status);
        const documented = operation(scenario.path, scenario.method).responses[String(scenario.status)];
        if (!documented) throw new Error("status is not documented");
        const spec = resolve(documented);

        for (const [name, headerRef] of Object.entries(spec.headers)) {
            const header = resolve(headerRef);
            expect(header.required, `${name} is documented as required`).toBe(true);
            expect(errorsIn(headerAjv, header.schema, response.headers.get(name)), name).toEqual([]);
        }
        const [content] = Object.entries(spec.content ?? {});
        if (content) {
            const [mediaType, { schema }] = content;
            expect(response.headers.get("Content-Type")).toContain(mediaType);
            const value: unknown = mediaType === "application/json" ? JSON.parse(body) : body;
            expect(errorsIn(bodyAjv, schema, value)).toEqual([]);
        } else {
            expect(body).toBe("");
        }
    });

    it.each([
        { long_url: "https://example.com/" },
        { long_url: "https://example.com/", ttl_seconds: 60 },
        { long_url: "https://example.com/", ttl_seconds: 2_592_000 },
        {},
        { long_url: "" },
        { long_url: 42 },
        { long_url: "https://example.com/".padEnd(2_049, "a") },
        { long_url: "https://example.com/", ttl_seconds: 59 },
        { long_url: "https://example.com/", ttl_seconds: 2_592_001 },
        { long_url: "https://example.com/", ttl_seconds: 60.5 },
        { long_url: "https://example.com/", ttl_seconds: null },
        { long_url: "https://example.com/", alias: "promo" },
    ])("[NFR-10] accepts or rejects request %# as the contract says", async (request) => {
        const { app } = createTestApp();
        const schema = operation("/links", "post").requestBody?.content["application/json"]?.schema;
        const allowedByContract = errorsIn(bodyAjv, schema, request).length === 0;

        const response = await app.request("/links", { method: "POST", body: JSON.stringify(request) });

        expect(response.status).toBe(allowedByContract ? 201 : 400);
    });

    it("[NFR-10] uses the documented error format for an unknown path", async () => {
        const { app } = createTestApp();

        const response = await app.request("/nothing-here");

        expect(errorsIn(bodyAjv, { $ref: "#/components/schemas/Error" }, await response.json())).toEqual([]);
    });
});
