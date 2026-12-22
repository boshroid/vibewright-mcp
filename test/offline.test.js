// Offline tests: a fake fetch stands in for VibeWright, so these need no network and no key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createServer } from "../src/index.js";

const FAKE_KEY = "vw_" + "0".repeat(40);

function fakeFetch(status, body) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  };
  fn.calls = calls;
  return fn;
}

async function connect(deps) {
  const server = createServer(deps);
  const client = new Client({ name: "test", version: "0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  return client;
}

const parse = (r) => JSON.parse(r.content[0].text);
const TOOLS = {
  get_datacenter_projects: "mcp-dc-projects",
  get_large_load_rules: "mcp-dc-large-load",
  get_upcoming_hearings: "mcp-dc-hearings",
  get_utility_rates: "mcp-utility-rates",
  get_contractor_license: "mcp-contractors",
  search_nonprofits: "mcp-search-nonprofits",
  get_nonprofit: "mcp-get-nonprofit",
  get_wages: "mcp-wages",
  get_local_business: "mcp-local-business",
  get_gpu_power_cost: "mcp-gpu-power-cost",
};
const ARGS = {
  get_utility_rates: { eiaid: 5416 },
  get_contractor_license: { name: "construction" },
  search_nonprofits: { name: "red cross" },
  get_nonprofit: { id: "53-0196605" },
  get_wages: { employer: "microsoft" },
  get_local_business: { industry: "car wash" },
};

test("lists 13 read-only tools with descriptions", async () => {
  const client = await connect({ fetchImpl: fakeFetch(200, {}), env: {} });
  const { tools } = await client.listTools();
  assert.equal(tools.length, 16);   // 2026-12-02: + get_guidance_record, + get_datacenter_permits
  for (const n of [...Object.keys(TOOLS), "get_server_info", "get_exposure", "get_major_customers", "recent_exposure_events", "get_guidance_record", "get_datacenter_permits"]) assert.ok(tools.some((t) => t.name === n), n);
  for (const t of tools) {
    assert.ok(t.description.length > 60, t.name);
    assert.equal(t.annotations.readOnlyHint, true, t.name);
    assert.equal(t.annotations.destructiveHint, false, t.name);
  }
});

test("every data tool POSTs JSON to its VibeWright function and wraps source, as-of and paid pointer", async () => {
  for (const [name, fn] of Object.entries(TOOLS)) {
    const f = fakeFetch(200, { count: 1, rows: [{ as_of: "2026-11-30" }] });
    const client = await connect({ fetchImpl: f, env: {} });
    const r = await client.callTool({ name, arguments: ARGS[name] || {} });
    assert.notEqual(r.isError, true, name);
    assert.equal(f.calls.length, 1, name);
    assert.match(f.calls[0].url, new RegExp(`^https://vibe-wright\\.com/api/apps/[0-9a-f]+/functions/${fn}$`), name);
    assert.equal(f.calls[0].init.method, "POST");
    assert.deepEqual(JSON.parse(f.calls[0].init.body), ARGS[name] || {}, name);
    assert.equal(f.calls[0].init.headers["x-api-key"], undefined, name);
    const j = parse(r);
    assert.match(j.source.url, /^https:\/\/vibe-wright\.com\//, name);
    assert.ok(j.source.name.length > 10, name);
    assert.match(j.as_of, /^\d{4}-\d{2}-\d{2}$/, name);
    assert.ok(j.paid_files && /^https:\/\/vibe-wright\.com\//.test(j.paid_files.page), name);
    assert.equal(j.max_rows_per_call, 25);
  }
});

test("as_of comes from the data when the function gives one, and the row page is the source", async () => {
  const f = fakeFetch(200, { kind: "license", source_asof: "2026-11-29", page: "https://vibe-wright.com/contractor/wa-x1" });
  const client = await connect({ fetchImpl: f, env: {} });
  const j = parse(await client.callTool({ name: "get_contractor_license", arguments: { license: "X1XXXXX" } }));
  assert.equal(j.as_of, "2026-11-29");
  assert.equal(j.as_of_basis, "source_asof");
  assert.equal(j.source.url, "https://vibe-wright.com/contractor/wa-x1");
  assert.equal(j.paid_files.status, "coming soon");
});

test("data center replies point at the US$149 snapshot / US$499 feed page", async () => {
  const f = fakeFetch(200, { count: 0, hearings: [] });
  const client = await connect({ fetchImpl: f, env: {} });
  const j = parse(await client.callTool({ name: "get_upcoming_hearings", arguments: { state: "VA", days_ahead: 14 } }));
  assert.equal(j.paid_files.page, "https://vibe-wright.com/datacenters/download");
  assert.match(j.paid_files.offer, /US\$149/);
  assert.match(j.paid_files.offer, /US\$499/);
});

test("no reply ever carries a checkout link", async () => {
  const client = await connect({ fetchImpl: fakeFetch(200, { ok: true }), env: {} });
  for (const name of [...Object.keys(TOOLS), "get_server_info"]) {
    const r = await client.callTool({ name, arguments: ARGS[name] || {} });
    assert.ok(!/checkout\.stripe|buy\.stripe|\/checkout/i.test(r.content[0].text), name);
  }
});

test("limit above 25 is rejected before any call", async () => {
  const f = fakeFetch(200, {});
  const client = await connect({ fetchImpl: f, env: {} });
  const r = await client.callTool({ name: "get_datacenter_projects", arguments: { limit: 100 } });
  assert.equal(r.isError, true);
  assert.equal(f.calls.length, 0);
});

test("key set: sent only as x-api-key to VibeWright, never echoed", async () => {
  const f = fakeFetch(200, { ok: true });
  const client = await connect({ fetchImpl: f, env: { VIBEWRIGHT_API_KEY: FAKE_KEY } });
  const r = await client.callTool({ name: "get_utility_rates", arguments: { state: "RI" } });
  assert.equal(f.calls[0].init.headers["x-api-key"], FAKE_KEY);
  assert.ok(!r.content[0].text.includes(FAKE_KEY));
  const info = await client.callTool({ name: "get_server_info", arguments: {} });
  const j = parse(info);
  assert.equal(j.api_key_set, true);
  assert.ok(!info.content[0].text.includes(FAKE_KEY));
});

test("HTTP errors come back as tool errors with the hub link", async () => {
  const f = fakeFetch(400, { error: "Pass a US state as a 2-letter code (VA) or full name." });
  const client = await connect({ fetchImpl: f, env: {} });
  const r = await client.callTool({ name: "get_utility_rates", arguments: { state: "ZZ" } });
  assert.equal(r.isError, true);
  const j = parse(r);
  assert.equal(j.code, "http_400");
  assert.equal(j.hub, "https://vibe-wright.com/utility-rates");
});

test("search_nonprofits and get_wages refuse empty arguments without a call", async () => {
  const f = fakeFetch(200, {});
  const client = await connect({ fetchImpl: f, env: {} });
  assert.equal((await client.callTool({ name: "search_nonprofits", arguments: {} })).isError, true);
  assert.equal((await client.callTool({ name: "get_wages", arguments: {} })).isError, true);
  assert.equal(f.calls.length, 0);
});

test("get_server_info makes no network call", async () => {
  const f = fakeFetch(200, {});
  const client = await connect({ fetchImpl: f, env: {} });
  const j = parse(await client.callTool({ name: "get_server_info", arguments: {} }));
  assert.equal(j.api_key_set, false);
  assert.equal(j.server, "vibewright-mcp");
  assert.ok(j.datasets.utility_rates && j.datasets.contractors);
  assert.equal(f.calls.length, 0);
});

test("exposure tools POST to mcp-exposure with the right mode", async () => {
  for (const [name, args, mode] of [["get_exposure", { ticker: "UNH" }, "company"], ["get_major_customers", { ticker: "SYM" }, "supplier"], ["recent_exposure_events", { days: 30 }, "events"]]) {
    const f = fakeFetch(200, { kind: mode, as_of: "2026-12-01" });
    const client = await connect({ fetchImpl: f, env: {} });
    const r = await client.callTool({ name, arguments: args });
    assert.notEqual(r.isError, true, name);
    assert.match(f.calls[0].url, /\/functions\/mcp-exposure$/, name);
    assert.deepEqual(JSON.parse(f.calls[0].init.body), { mode, ...args }, name);
    const j = parse(r);
    assert.equal(j.source.url, "https://vibe-wright.com/exposure");
    assert.equal(j.as_of, "2026-12-01");
  }
  const f = fakeFetch(200, {});
  const client = await connect({ fetchImpl: f, env: {} });
  const r = await client.callTool({ name: "get_exposure", arguments: {} });
  assert.equal(r.isError, true);
  assert.equal(f.calls.length, 0);
});

test("get_datacenter_permits reads the public trail rows and keeps the link basis", async () => {
  const trail = [{ slug: "tx-denton-qts-fort-worth", name: "QTS Fort Worth", place_name: "Fort Worth, TX", as_of: "2026-12-02", counts: { permits: 2 },
    bases: ["named: ..."], rows: [
      { n: "PB24-07034", d: "2024-05-07", r: "grid", u: "https://example.test/rec", link: { kind: "project", name: "QTS Fort Worth", slug: "tx-denton-qts-fort-worth", method: "named", basis: "named: QTS" } },
      { n: "PB24-07417", d: "2024-05-14", r: "direct", link: { kind: "project", name: "QTS Fort Worth", slug: "tx-denton-qts-fort-worth", method: "named", basis: "named: QTS" } },
    ] }];
  const f = fakeFetch(200, trail);
  const client = await connect({ fetchImpl: f, env: {} });
  const r = await client.callTool({ name: "get_datacenter_permits", arguments: { project: "tx-denton-qts-fort-worth", relevance: "direct" } });
  assert.notEqual(r.isError, true);
  assert.match(f.calls[0].url, /\/entities\/DcPermitTrail\?/);
  assert.equal(f.calls[0].init.method, "GET");
  const j = parse(r);
  assert.equal(j.source.url, "https://vibe-wright.com/datacenter-permit-trail/tx-denton-qts-fort-worth");
  assert.equal(j.as_of, "2026-12-02");
  assert.equal(j.data.permits.length, 1);
  assert.equal(j.data.permits[0].permit_number, "PB24-07417");
  assert.equal(j.data.permits[0].link.method, "named");
  const nf = await (await connect({ fetchImpl: fakeFetch(200, []), env: {} })).callTool({ name: "get_datacenter_permits", arguments: { project: "nope" } });
  assert.equal(nf.isError, true);
});
