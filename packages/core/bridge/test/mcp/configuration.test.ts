// Tests for mcp/configuration.ts: each shape's text for the server's URL, the
// order of the file types and shapes, and the repo's .mcp.json, which live
// tests use, written from it.

import fs from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";
import YAML from "yaml";
import { DEFAULT_MCP_PORT } from "../../src/config.js";
import { type McpFileType, mcpConfigurations } from "../../src/mcp/configuration.js";

const URL = "http://127.0.0.1:4321/mcp";

const text = (fileType: McpFileType, shape: string): string => {
	const found = mcpConfigurations(URL)
		.find((configuration) => configuration.fileType === fileType)
		?.shapes.find((entry) => entry.shape === shape);

	if (found === undefined) {
		throw new Error(`No ${fileType} shape ${shape}`);
	}

	return found.text;
};

test("lists JSON, then TOML, then YAML, each with its shapes in order", () => {
	expect(mcpConfigurations(URL).map(({ fileType, label, shapes }) => ({ fileType, label, shapes: shapes.map(({ shape }) => shape) }))).toEqual([
		{
			fileType: "json",
			label: "JSON",
			shapes: ['mcpServers, type "http"', "mcpServers, serverUrl", "mcpServers, httpUrl", 'mcpServers, type "streamableHttp"', 'servers, type "http"', 'mcp.servers, type "remote"', "context_servers"],
		},
		{ fileType: "toml", label: "TOML", shapes: ["mcp_servers"] },
		{ fileType: "yaml", label: "YAML", shapes: ['mcpServers list, type "streamable-http"', 'extensions, type "streamable_http"'] },
	]);
});

test("names at least one client for each shape", () => {
	for (const { shapes } of mcpConfigurations(URL)) {
		for (const { clients } of shapes) {
			expect(clients.length).toBeGreaterThan(0);
		}
	}
});

test.each([
	['mcpServers, type "http"', { mcpServers: { "sentient-systems": { type: "http", url: URL } } }],
	["mcpServers, serverUrl", { mcpServers: { "sentient-systems": { serverUrl: URL } } }],
	["mcpServers, httpUrl", { mcpServers: { "sentient-systems": { httpUrl: URL } } }],
	['mcpServers, type "streamableHttp"', { mcpServers: { "sentient-systems": { type: "streamableHttp", url: URL } } }],
	['servers, type "http"', { servers: { "sentient-systems": { type: "http", url: URL } } }],
	['mcp.servers, type "remote"', { mcp: { servers: { "sentient-systems": { type: "remote", url: URL, oauth: false } } } }],
	["context_servers", { context_servers: { "sentient-systems": { url: URL } } }],
])("gives the JSON shape %s for the URL", (shape, expected) => {
	expect(JSON.parse(text("json", shape))).toEqual(expected);
});

test("gives the TOML table for the URL, named as the server names itself", () => {
	expect(text("toml", "mcp_servers")).toBe(`[mcp_servers.sentient-systems]\nurl = "${URL}"`);
});

test.each([
	['mcpServers list, type "streamable-http"', { mcpServers: [{ name: "sentient-systems", type: "streamable-http", url: URL }] }],
	['extensions, type "streamable_http"', { extensions: { "sentient-systems": { name: "sentient-systems", type: "streamable_http", enabled: true, uri: URL } } }],
])("gives the YAML shape %s for the URL", (shape, expected) => {
	expect(YAML.parse(text("yaml", shape))).toEqual(expected);
});

// The repo's .mcp.json points live tests at the default port, so a change of
// the first JSON shape or the port fails here until the file changes too.
test("matches the repo's .mcp.json at the default port", () => {
	const file = fs.readFileSync(path.resolve(import.meta.dirname, "../../../../../.mcp.json"), "utf8");
	const json = mcpConfigurations(`http://127.0.0.1:${DEFAULT_MCP_PORT}/mcp`).find(({ fileType }) => fileType === "json");

	expect(file.replace(/\r\n/g, "\n").trimEnd()).toBe(json?.shapes[0]?.text);
});
