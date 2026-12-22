#!/usr/bin/env node
// stdio entry point: npx -y vibewright-mcp
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./index.js";
import { apiKey, VERSION } from "./api.js";

const server = createServer();
await server.connect(new StdioServerTransport());
// stderr only: stdout carries the protocol. Never log the key itself.
console.error(`vibewright-mcp ${VERSION} ready (${apiKey() ? "VIBEWRIGHT_API_KEY set (reserved; not needed today)" : "free, no key needed"})`);
