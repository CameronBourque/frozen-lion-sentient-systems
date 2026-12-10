// Tests for mcp/configuration.ts: each file format's text for the server's
// URL, and the repo's .mcp.json, which live tests use, written from it.

import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import { DEFAULT_MCP_PORT } from "../../src/config.js";
import { mcpConfigurations } from "../../src/mcp/configuration.js";

const URL = "http://127.0.0.1:4321/mcp";

test("gives the JSON entry for the URL, named as the server names itself", () => {
	expect(mcpConfigurations(URL)).toEqual([{ format: "json", label: "JSON", text: expect.any(String) as string }]);
	expect(JSON.parse(mcpConfigurations(URL)[0]!.text)).toEqual({ mcpServers: { "sentient-systems": { type: "http", url: URL } } });
});

// The repo's .mcp.json points live tests at the default port, so a change of
// the JSON or the port fails here until the file changes too.
test("matches the repo's .mcp.json at the default port", () => {
	const file = fs.readFileSync(path.resolve(import.meta.dirname, "../../../../../.mcp.json"), "utf8");
	const json = mcpConfigurations(`http://127.0.0.1:${DEFAULT_MCP_PORT}/mcp`).find(({ format }) => format === "json");

	expect(file.replace(/\r\n/g, "\n").trimEnd()).toBe(json?.text);
});
