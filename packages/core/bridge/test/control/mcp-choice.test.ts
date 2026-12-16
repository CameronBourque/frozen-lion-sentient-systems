// Tests for control/mcp-choice.ts: the configuration a choice shows, and the
// fallback for a choice that the configurations no longer hold.

import { describe, expect, test } from "vitest";
import { chosenIn, firstMcpChoice } from "../../src/control/mcp-choice.js";
import { mcpConfigurations } from "../../src/mcp/configuration.js";

const CONFIGURATIONS = mcpConfigurations("http://127.0.0.1:4320/mcp");

describe("chosenIn", () => {
	test("starts on the first shape of JSON", () => {
		const { configuration, shape } = chosenIn(CONFIGURATIONS, firstMcpChoice());

		expect(configuration.fileType).toBe("json");
		expect(shape).toBe(CONFIGURATIONS[0].shapes[0]);
	});

	test("shows the chosen file type's chosen shape", () => {
		const { shape } = chosenIn(CONFIGURATIONS, { fileType: "yaml", shapes: new Map([["yaml", "extensions, type \"streamable_http\""]]) });

		expect(shape.clients).toEqual(["Goose"]);
	});

	test("falls back to the first file type and shape that the configurations hold", () => {
		const { configuration, shape } = chosenIn(CONFIGURATIONS.slice(1), { fileType: "json", shapes: new Map([["toml", "gone"]]) });

		expect(configuration.fileType).toBe("toml");
		expect(shape).toBe(CONFIGURATIONS[1].shapes[0]);
	});
});
