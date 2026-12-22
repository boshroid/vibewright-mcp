// Live smoke test: spawns the real stdio server (as npx would) and calls the live VibeWright functions.
// Run: node test/smoke-live.mjs   (free, no key; about 12 small calls)
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../src/cli.js", import.meta.url));
const env = { ...process.env };
delete env.VIBEWRIGHT_API_KEY;
const transport = new StdioClientTransport({ command: process.execPath, args: [cli], env, stderr: "ignore" });
const client = new Client({ name: "smoke", version: "0" });
await client.connect(transport);

let failures = 0;
const wrapped = (j) => /^https:\/\/vibe-wright\.com\//.test(j.source.url) && /^\d{4}-\d{2}-\d{2}$/.test(j.as_of) && j.paid_files && j.paid_files.page;
async function check(name, args, expect) {
  const r = await client.callTool({ name, arguments: args });
  const text = r.content[0].text;
  let pass;
  try {
    const j = JSON.parse(text);
    pass = expect(r, j) && (r.isError || name === "get_server_info" || wrapped(j));
  } catch {
    pass = false;
  }
  if (!pass) failures++;
  const j = (() => { try { return JSON.parse(text); } catch { return {}; } })();
  console.log(`${pass ? "PASS" : "FAIL"}  ${name} ${JSON.stringify(args)}  as_of=${j.as_of || "-"}  -> ${text.replace(/\s+/g, " ").slice(0, 150)}`);
}

const { tools } = await client.listTools();
console.log(`tools: ${tools.length} (${tools.map((t) => t.name).join(", ")})`);
if (tools.length !== 14) failures++;

const n = (v) => (Array.isArray(v) ? v.length : -1);
await check("get_server_info", {}, (r, j) => !r.isError && j.api_key_set === false);
await check("get_datacenter_projects", { state: "Virginia", limit: 2 }, (r, j) => !r.isError && j.data.count_returned > 0);
await check("get_large_load_rules", { state: "VA", limit: 2 }, (r, j) => !r.isError && n(j.data.rules) > 0);
await check("get_upcoming_hearings", { days_ahead: 30, limit: 3 }, (r, j) => !r.isError && Array.isArray(j.data.hearings));
await check("get_utility_rates", { eiaid: 5416 }, (r, j) => !r.isError && j.data.eiaid === 5416 && /\/utility\//.test(j.source.url));
await check("get_utility_rates", { utility: "georgia power", limit: 3 }, (r, j) => !r.isError && n(j.data.utilities) > 0);
await check("get_utility_rates", { state: "RI" }, (r, j) => !r.isError && n(j.data.utilities) > 0);
await check("get_contractor_license", { name: "construction", city: "Spokane", limit: 3 }, (r, j) => !r.isError && n(j.data.licenses) > 0);
await check("get_contractor_license", {}, (r, j) => !r.isError && j.data.kind === "state" && j.data.active > 0);
await check("search_nonprofits", { name: "red cross", limit: 2 }, (r, j) => !r.isError && j.data.count > 0);
await check("get_nonprofit", { id: "53-0196605" }, (r, j) => !r.isError && j.data.found === true);
await check("get_wages", { employer: "microsoft", limit: 1 }, (r, j) => !r.isError && j.data.count > 0);
await check("get_local_business", { county: "Maricopa", state: "AZ", industry: "car wash" }, (r, j) => !r.isError && j.data.kind === "place_industry");
await check("get_gpu_power_cost", { state: "WA", gpus: [{ gpu: "rtx-4090", count: 1 }] }, (r, j) => !r.isError && j.data != null);
await check("get_major_customers", { ticker: "SYM", limit: 3 }, (r, j) => !r.isError && j.data != null);

await client.close();
console.log(failures ? `${failures} FAILED` : "ALL PASS");
process.exit(failures ? 1 : 0);
