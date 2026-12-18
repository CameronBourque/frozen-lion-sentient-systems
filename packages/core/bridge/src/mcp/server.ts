// MCP server: docs/design/core/mcp-server/README.md

import { McpServer } from "@modelcontextprotocol/server";
import packageJson from "../../package.json" with { type: "json" };
import { setGovernment, setPolicies, unlockPolicies } from "../actions/government.js";
import { endTurn } from "../actions/turn.js";
import { registerAction } from "./action.js";
import { registerCityTools } from "./city-tools.js";
import { registerCongressTools } from "./congress-tools.js";
import type { ToolContext } from "./context.js";
import { registerDiplomacyTools } from "./diplomacy-tools.js";
import { registerEraTools } from "./era-tools.js";
import { registerEspionageTools } from "./espionage-tools.js";
import { registerGovernorTools } from "./governor-tools.js";
import { registerGreatPeopleTools } from "./great-people-tools.js";
import { registerMemoryTools } from "./memory-tools.js";
import { registerReligionTools } from "./religion-tools.js";
import { registerResearchTools } from "./research-tools.js";
import { registerStateTools } from "./state-tools.js";
import { registerUnitTools } from "./unit-tools.js";

export const SERVER_NAME = "sentient-systems";

// HTTP builds a server for each request, so a server holds no state.
export function createServer(context: ToolContext): McpServer {
	const server = new McpServer({ name: SERVER_NAME, version: packageJson.version });

	registerStateTools(server, context);
	registerUnitTools(server, context);
	registerCityTools(server, context);
	registerResearchTools(server, context);
	registerAction(server, context, setPolicies);
	registerAction(server, context, unlockPolicies);
	registerAction(server, context, setGovernment);
	registerEraTools(server, context);
	registerReligionTools(server, context);
	registerGovernorTools(server, context);
	registerGreatPeopleTools(server, context);
	registerDiplomacyTools(server, context);
	registerEspionageTools(server, context);
	registerCongressTools(server, context);
	registerAction(server, context, endTurn);
	registerMemoryTools(server, context);

	return server;
}
