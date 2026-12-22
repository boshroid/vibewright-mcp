// HTTP layer: calls VibeWright's public read-only data functions. No data is bundled in this package; every answer
// comes from the live functions at the moment you ask. Free and keyless today, at most 25 rows per call.

export const VERSION = "0.3.0";
export const API_KEY_ENV = "VIBEWRIGHT_API_KEY";
export const MAX_ROWS = 25;
export const SITE = "https://vibe-wright.com";
export const VW_BASE_URL =
  process.env.VIBEWRIGHT_BASE_URL || `${SITE}/api/apps/6aa29a276bf632c3165b3331/functions`;
export const CONTACT = "ross@vibe-wright.com";

const MAX_TEXT = 90_000; // characters of JSON returned to the model per call
const TIMEOUT_MS = 30_000;
const USER_AGENT = `vibewright-mcp/${VERSION}`;

// Public product and hub pages only. Never a checkout link.
const DC_PAID = {
  status: "on sale",
  offer: "Data center Snapshot US$149 one time; Policy & Tariff Feed US$499 a year (weekly changes email)",
  page: `${SITE}/datacenters/download`,
};
const soon = (page, files_on_sale_today) => ({
  status: "coming soon",
  offer: `Bulk access with ${API_KEY_ENV} is coming soon.`,
  page,
  ...(files_on_sale_today ? { files_on_sale_today } : {}),
});

/** One entry per dataset: what the source is, where to read it, and where the paid files are. */
export const DATASETS = Object.freeze({
  datacenters: {
    vintage: "Tracker of primary records, rebuilt as records change; each project carries status_as_of and each hearing list a release date",
    name: "VibeWright US data center tracker (primary public records: county and city records, state agencies, utility-commission filings, court records, company releases, SEC filings)",
    hub: `${SITE}/datacenters`,
    method: `${SITE}/datacenters/method`,
    paid: DC_PAID,
  },
  tariffs: {
    vintage: "Each rule carries its own status_date from the commission or utility document",
    name: "VibeWright large-load (data center) tariff tracker (commission dockets, tariff sheets, statutes)",
    hub: `${SITE}/datacenters/tariffs`,
    method: `${SITE}/datacenters/method`,
    paid: DC_PAID,
  },
  utility_rates: {
    vintage: "OpenEI URDB bulk file checked nightly; EIA-861 2025 (released Oct 2026)",
    name: "VibeWright utility rate cards (OpenEI U.S. Utility Rate Database, CC0, NLR/DOE; EIA Form EIA-861)",
    hub: `${SITE}/utility-rates`,
    paid: soon(`${SITE}/utility-rates`),
  },
  contractors: {
    vintage: "State board open-data file, rebuilt from the latest file; each row carries source_asof",
    name: "VibeWright contractor licence lookup (state board open data; business entities only)",
    hub: `${SITE}/contractor-license-lookup`,
    paid: soon(`${SITE}/contractor-license-lookup`),
  },
  nonprofits: {
    vintage: "IRS Form 990-series e-file, tax year 2024 returns (2023 and 2025 where filed); CRA T3010 periods ending in 2025",
    name: "VibeWright nonprofit library (IRS Form 990-series e-file data; CRA T3010)",
    hub: `${SITE}/nonprofits`,
    method: `${SITE}/nonprofits/method`,
    paid: soon(`${SITE}/nonprofits`, `${SITE}/nonprofits/download`),
  },
  wages: {
    vintage: "DOL OFLC LCA disclosure files FY2024 Q1 to FY2026 Q4; ESDC Job Bank 2026 wages",
    name: "VibeWright wages library (DOL OFLC Labor Condition Applications; ESDC Job Bank)",
    hub: `${SITE}/wages`,
    method: `${SITE}/wages/method`,
    paid: soon(`${SITE}/wages`, `${SITE}/wages/download`),
  },
  business: {
    vintage: "Census County Business Patterns 2023, BLS QCEW 2023, SBA 7(a) FY2010-FY2016 cohort; StatCan Business Register June 2026",
    name: "VibeWright local business counts (Census County Business Patterns, BLS QCEW, SBA 7(a); StatCan)",
    hub: `${SITE}/business-data`,
    method: `${SITE}/business-data/method`,
    paid: soon(`${SITE}/business-data`, `${SITE}/business-data/before-you-buy`),
  },
  exposure: {
    vintage: "SEC EDGAR Form 8-K items since Sep 2023 and 10-K/10-Q customer-concentration disclosures since 2021; rebuilt each weekday",
    name: "VibeWright supplier exposure (SEC Form 8-K Items 1.02, 1.03, 1.05, 4.01, 4.02 joined to the 10%+ customer disclosures in other filers' 10-K and 10-Q filings)",
    hub: `${SITE}/exposure`,
    method: `${SITE}/exposure-method`,
    paid: {
      status: "on sale",
      offer: "Supplier exposure report, one company: US$49 one time, emailed within one business day. Alerts: coming soon.",
      page: `${SITE}/exposure`,
    },
  },
  guidance: {
    vintage: "SEC EDGAR 8-K earnings releases (Item 2.02) and Item 7.01 updates filed since Jan 2025; results first reported since Oct 2025; refreshed each weekday",
    name: "VibeWright Guidance Ledger (company guidance vs reported results, both quoted from SEC filings)",
    hub: `${SITE}/guidance-ledger`,
    method: `${SITE}/guidance-ledger-method`,
    paid: { status: "free", offer: "All published pairs as a free CSV.", page: `${SITE}/data/guidance-ledger.csv` },
  },
  permits: {
    vintage: "City and county open-data permit portals (Fort Worth, Dallas, Austin, Mesa, Chicago; Prince William County planning cases), re-pulled daily; new permits are held until classified",
    name: "VibeWright data center and grid-equipment building permits (city open data), each linked to a tracker project or operator only with a stated basis",
    hub: `${SITE}/datacenter-permits`,
    method: `${SITE}/datacenter-permits/method`,
    paid: { ...DC_PAID, offer: `${DC_PAID.offer}; every permit is the dc_permits table` },
  },
  gpu_power: {
    vintage: "Vendor board-power specs; EIA-861 2025 utility prices and the latest EIA Electric Power Monthly state averages",
    name: "VibeWright GPU electricity cost calculator (vendor board-power specs; EIA-861 and EIA Electric Power Monthly prices)",
    hub: `${SITE}/gpu-power-cost`,
    paid: soon(`${SITE}/gpu-power-cost`),
  },
});

export function apiKey(env = process.env) {
  const k = env[API_KEY_ENV];
  return k && String(k).trim() ? String(k).trim() : null;
}

function clip(text) {
  if (text.length <= MAX_TEXT) return text;
  return `${text.slice(0, MAX_TEXT)}\n... [truncated at ${MAX_TEXT} characters; narrow the request]`;
}

export function fail(message, extra = {}) {
  return { isError: true, content: [{ type: "text", text: JSON.stringify({ error: message, ...extra }, null, 1) }] };
}

const today = () => new Date().toISOString().slice(0, 10);
const DATE_RX = /^\d{4}-\d{2}-\d{2}/;

/** The data's own as-of date when the function gives one; otherwise the day it was read. */
export function asOf(body) {
  if (!body || typeof body !== "object") return { as_of: today(), as_of_basis: "retrieved" };
  const keys = ["as_of", "source_asof", "checked_at", "release_date", "built_at", "updated"];
  for (const k of keys) if (typeof body[k] === "string" && DATE_RX.test(body[k])) return { as_of: body[k].slice(0, 10), as_of_basis: k };
  const rel = body.release;
  if (rel && typeof rel === "object") {
    for (const k of ["date", "built", "built_at", "as_of", "released"]) {
      if (typeof rel[k] === "string" && DATE_RX.test(rel[k])) return { as_of: rel[k].slice(0, 10), as_of_basis: `release.${k}` };
    }
  } else if (typeof rel === "string" && DATE_RX.test(rel)) return { as_of: rel.slice(0, 10), as_of_basis: "release" };
  // First row-level as_of in a list (utility and contractor rows carry one each).
  for (const v of Object.values(body)) {
    if (Array.isArray(v) && v[0] && typeof v[0] === "object" && typeof v[0].as_of === "string") return { as_of: v[0].as_of, as_of_basis: "rows" };
  }
  return { as_of: today(), as_of_basis: "retrieved (live read; this reply states no build date, see data_vintage)" };
}

/** The most specific page to cite: the row's own page when there is exactly one, else the dataset hub. */
function sourceUrl(body, ds) {
  if (body && typeof body === "object") {
    if (typeof body.page === "string") return body.page;
    if (typeof body.state_page === "string") return body.state_page;
    if (typeof body.place_page === "string") return body.place_page;
    if (typeof body.industry_page === "string") return body.industry_page;
  }
  return ds.hub;
}

async function fetchJson(fetchImpl, url, init) {
  let res;
  try {
    res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (err) {
    return { network: String((err && err.message) || err) };
  }
  const text = await res.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { res, body, text };
}

/**
 * Call a VibeWright public read-only function.
 * @param {string} fn function name (e.g. "mcp-dc-projects")
 * @param {keyof typeof DATASETS} dataset which dataset the reply is from (source, as-of and paid pointer)
 * @param {object} args tool arguments (undefined and empty values are dropped)
 * @param {{ fetchImpl?: typeof fetch, env?: object }} deps
 */
export async function callVibeWright(fn, dataset, args, { fetchImpl = globalThis.fetch, env = process.env } = {}) {
  const ds = DATASETS[dataset];
  const clean = Object.fromEntries(Object.entries(args || {}).filter(([, v]) => v !== undefined && v !== null && v !== ""));
  const headers = { Accept: "application/json", "Content-Type": "application/json", "User-Agent": USER_AGENT };
  const key = apiKey(env);
  // Reserved for paid bulk access later. Sent only to the VibeWright functions; never logged or echoed.
  if (key) headers["x-api-key"] = key;

  const r = await fetchJson(fetchImpl, `${VW_BASE_URL}/${fn}`, { method: "POST", headers, body: JSON.stringify(clean) });
  if (r.network) return fail(`Could not reach VibeWright: ${r.network}`, { code: "network", hub: ds.hub });
  const errText = (r.body && typeof r.body === "object" && r.body.error) || (r.text || "").trim().slice(0, 300) || "Request failed";
  if (!r.res.ok) {
    const extra = r.body && typeof r.body === "object" ? { ...r.body } : {};
    delete extra.error;
    return fail(`${errText} (HTTP ${r.res.status})`, { code: `http_${r.res.status}`, hub: ds.hub, ...extra });
  }
  const meta = {
    source: { name: ds.name, url: sourceUrl(r.body, ds) },
    ...asOf(r.body),
    data_vintage: ds.vintage,
    retrieved_at: new Date().toISOString(),
    paid_files: ds.paid,
    max_rows_per_call: MAX_ROWS,
  };
  return { content: [{ type: "text", text: clip(JSON.stringify({ ...meta, data: r.body }, null, 1)) }] };
}

/**
 * Read public page rows straight from VibeWright's entity store (anonymous, read-only; the same rows the pages show).
 * Used by get_datacenter_permits. Returns the parsed rows or a fail() reply.
 */
export async function readEntity(entity, query, { fields, limit = 100 } = {}, { fetchImpl = globalThis.fetch } = {}) {
  const p = new URLSearchParams({ limit: String(limit) });
  if (query && Object.keys(query).length) p.set("q", JSON.stringify(query));
  if (fields) p.set("fields", fields.join(","));
  const url = `${SITE}/api/apps/6aa29a276bf632c3165b3331/entities/${entity}?${p}`;
  const r = await fetchJson(fetchImpl, url, { method: "GET", headers: { Accept: "application/json", "User-Agent": USER_AGENT } });
  if (r.network) return { error: fail(`Could not reach VibeWright: ${r.network}`, { code: "network", hub: DATASETS.permits.hub }) };
  if (!r.res.ok || !Array.isArray(r.body)) return { error: fail(`Request failed (HTTP ${r.res.status})`, { code: `http_${r.res.status}`, hub: DATASETS.permits.hub }) };
  return { rows: r.body.filter((x) => x && x.published !== false) };
}

/** Wrap a permits answer with the same source / as-of / paid metadata as every other tool. */
export function permitsReply(body, page) {
  const ds = DATASETS.permits;
  const meta = {
    source: { name: ds.name, url: page || ds.hub, method: ds.method },
    ...asOf(body),
    data_vintage: ds.vintage,
    retrieved_at: new Date().toISOString(),
    paid_files: ds.paid,
    max_rows_per_call: MAX_ROWS,
  };
  return { content: [{ type: "text", text: clip(JSON.stringify({ ...meta, data: body }, null, 1)) }] };
}

/** Offline: what this server covers, whether a key is set (never the key), and where the paid files are. */
export function serverInfo(env = process.env) {
  const info = {
    server: "vibewright-mcp",
    version: VERSION,
    api_key_set: Boolean(apiKey(env)),
    key_env_var: API_KEY_ENV,
    key_note: `Not needed today: every tool is free and keyless, capped at ${MAX_ROWS} rows per call. ${API_KEY_ENV} is reserved for paid bulk access later.`,
    base_url: VW_BASE_URL,
    datasets: Object.fromEntries(Object.entries(DATASETS).map(([k, d]) => [k, { source: d.name, data_vintage: d.vintage, hub: d.hub, paid_files: d.paid }])),
    terms: `${SITE}/terms`,
    contact: CONTACT,
    not_advice: "Public records only: no predictions, no scores, not legal, financial or investment advice.",
  };
  return { content: [{ type: "text", text: JSON.stringify(info, null, 1) }] };
}
