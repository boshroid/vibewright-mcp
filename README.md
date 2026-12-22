# VibeWright: public-records data for Claude, Cursor and other AI tools

[VibeWright](https://vibe-wright.com) is an independent publisher of public-records data in Ontario, Canada. It tracks
US data center projects, local votes, utility large-load tariffs, nonprofit filings, H-1B wages and city finances, and
links every figure to its source. This repository holds `vibewright-mcp`, the open-source server that lets an AI tool
look those records up.

- [US Data Center Tracker](https://vibe-wright.com/datacenters)
- [Data Library](https://vibe-wright.com/data-library)
- [Ways to connect](https://vibe-wright.com/connector)

VibeWright at vibe-wright.com is not connected to vibewright.ai, Vibewright Labs or the Vibewright desktop app.

## vibewright-mcp

**Two ways to use it.** The quickest is the hosted connector: paste `https://vibe-wright.com/api/mcp` into Claude (Settings -> Connectors -> Add custom connector) or ChatGPT, sign in, and it's on: nothing to install and nothing to keep running. Step-by-step: <https://vibe-wright.com/connector>. Or run this package locally with `npx`, as below.


Ask your agent about US data center projects, utility large-load tariffs and upcoming hearings, the electric rate a
utility charges, whether a Washington contractor's bond and insurance are current, a nonprofit's Form 990 figures, what
an employer offered on its H-1B applications, or how many car washes a county already has. Every answer comes with the
public record it was read from and its as-of date.

An open-source (MIT) [Model Context Protocol](https://modelcontextprotocol.io) server for Claude Desktop, Claude Code,
Cursor and any other MCP client. It runs on your machine and calls [VibeWright](https://vibe-wright.com)'s public,
read-only data functions. **Free, no key, no sign-up.** At most 25 rows per call.

It's the sister of [yieldterminal-mcp](https://github.com/boshroid/yieldterminal-sec-data/tree/main/mcp) (SEC-checked company data).

## Install

You need Node.js 20 or later.

**Claude Code**

```bash
claude mcp add vibewright -- npx -y vibewright-mcp
```

**Claude Desktop.** Open Settings > Developer > Edit Config and add this to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "vibewright": {
      "command": "npx",
      "args": ["-y", "vibewright-mcp"]
    }
  }
}
```

If Claude Desktop on Windows can't find `npx`, use `"command": "cmd"` and `"args": ["/c", "npx", "-y", "vibewright-mcp"]`.

**Cursor.** Put the same `mcpServers` block in `~/.cursor/mcp.json`.

**Any other client** runs the same command: `npx -y vibewright-mcp` over stdio.

## Open isn't free: what you're paying for

The code is MIT and every number comes from public records. You can rebuild all of it yourself. The real question is
what that costs you.

| | Rebuild it yourself | This server | Paid files |
|---|---|---|---|
| Price | $0 in data, plus your time | **Free**, 25 rows a call | Data centers: **US$149** Snapshot, **US$499/yr** Policy & Tariff Feed. Others: coming soon |
| Data center projects | County agendas, state incentive lists, commission filings and court records in 50 states, read one by one | Each field with its tier and primary source | Every project and field, with sources, as files |
| Large-load tariffs | Commission dockets and tariff sheets in 33+ states | Thresholds, minimum demand, term, exit fee, collateral | Full table plus a weekly changes email (Feed) |
| Utility rates | The 60k-row URDB file, current-tariff rules, unit fixes, bill maths, EIA-861 joins | Headline tariffs, bills at 500 / 1,000 kWh, flags | Coming soon |
| Contractor licences | State open data, minus sole owners, plus bond / insurance / workers' comp joins | Business-entity licences with flags | Coming soon |
| Nonprofits, wages, business counts | IRS e-file XML, DOL LCA files, Census CBP + BLS QCEW cross-checks | Checked figures with tiers | Coming soon with an API key; files on sale today on each library's download page |
| Keeping it current | Your cron job, and your pager | Done | Done |

- Data center Snapshot and Feed: [vibe-wright.com/datacenters/download](https://vibe-wright.com/datacenters/download).
- `VIBEWRIGHT_API_KEY` is optional and does nothing today. It is reserved for paid bulk access later; when it is set,
  the server sends it only to vibe-wright.com and never prints it.

## Tools

| Tool | What it returns |
|---|---|
| `get_datacenter_projects` | US data center projects named in a primary record, by state, county, company, ticker or status |
| `get_large_load_rules` | Utility large-load tariffs: MW threshold, minimum demand, contract term, exit fee, collateral |
| `get_upcoming_hearings` | Upcoming data center hearings, votes and commission conferences, and how to comment |
| `get_utility_rates` | Electric rate cards for about 2,800 utilities: default R/C/I tariffs, bills at 500 and 1,000 kWh, EIA-861 average, flags |
| `get_contractor_license` | Washington contractor licences held by business entities: status, bond, insurance, workers' comp, flags |
| `search_nonprofits` | US nonprofits, US foundations and Canadian charities by name, state or city |
| `get_nonprofit` | One organisation by EIN or CRA business number: figures by year with tiers, grants, funders |
| `get_wages` | Offered wages on certified H-1B / H-1B1 / E-3 applications by employer or occupation; Canada Job Bank wages |
| `get_local_business` | Establishments, employees, payroll and growth for 40 Main Street industries in the 100 largest US counties |
| `get_gpu_power_cost` | What GPUs cost in electricity to run, by ZIP or state |
| `get_exposure` | Which SEC filers name a company as a 10%+ customer (quoted from their 10-K/10-Q, with match confidence), plus its distress-type 8-K history |
| `get_major_customers` | The customers a company itself names as 10%+ of revenue or receivables in its 10-K/10-Q, with the share, period, filing and quote |
| `recent_exposure_events` | Latest 8-K Items 1.02/1.03/1.05/4.01/4.02 at companies other filers name as a major customer, with who was exposed |
| `get_datacenter_permits` | Data center and grid-equipment building permits from city open data (Fort Worth, Dallas, Austin, Mesa, Chicago; Prince William planning cases), each tied to a tracker project or operator only with a stated basis |
| `get_server_info` | Datasets, sources, row cap, whether a key is set, and where the paid files are. No network call |

Every tool is read-only. Every reply is JSON with:

- `source`: the dataset and the page to cite (the row's own page when there is one);
- `as_of` and `as_of_basis`: the data's own date when the reply states one, otherwise the day it was read;
- `data_vintage`: which release of the public source it is built from;
- `paid_files`: where the full files are (a public product page; never a checkout link);
- `data`: the reply itself, with each figure's tier (verified, checked, withheld) where the dataset has them.

## Example prompts

- "What data center hearings are coming up in Virginia in the next two weeks?"
- "Compare the minimum demand charge in Dominion's and AEP Ohio's data center tariffs."
- "What does Georgia Power charge a household using 1,000 kWh, and when did that rate start?"
- "Which Spokane roofing companies have a contractor bond that was cancelled?"
- "How much did the American Red Cross report in revenue, and which figures are verified?"
- "What did Microsoft offer software developers on its H-1B applications?"
- "How many car washes are there in Maricopa County, and how fast has that grown?"

## What this is and isn't

- This package is only the access layer. It ships no data: every answer comes from the live functions when you ask.
- The MIT licence covers this code, not the data. Data use falls under [VibeWright's terms](https://vibe-wright.com/terms)
  and each source's own licence (shown in each reply's attribution).
- Contractor data covers business entities only. Sole owners are never included, so a missing name doesn't mean
  unlicensed. Verify with the state board before hiring.
- Utility rates are compiled from public tariffs and may lag. Check the linked tariff before quoting a customer.
- Public records only: no predictions, no scores, and not legal, financial or investment advice.

## Develop

```bash
npm install
npm test              # offline tests with a fake API (no network)
npm run smoke         # live: spawns the server over stdio and calls the real functions (free)
```

Contact: ross@vibe-wright.com
