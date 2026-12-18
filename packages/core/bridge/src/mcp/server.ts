// MCP server: docs/design/core/mcp-server/README.md

import { McpServer } from "@modelcontextprotocol/server";
import packageJson from "../../package.json" with { type: "json" };
import type { ActionSpec } from "../actions/actions.js";
import { cityAttack, decideCity, purchase, purchaseTile, setProduction, siloStrike } from "../actions/cities.js";
import { proposeInCongress, voteInCongress } from "../actions/congress.js";
import { declareWar, proposePeace, respondToDeal, respondToSession, sendEnvoys } from "../actions/diplomacy.js";
import { chooseDedications } from "../actions/era.js";
import { chooseEscapeRoute, spyMission, spyTravel } from "../actions/espionage.js";
import { setGovernment, setPolicies, unlockPolicies } from "../actions/government.js";
import { appointGovernor, assignGovernor, promoteGovernor } from "../actions/governors.js";
import { chooseArtifact, moveGreatWork, recruitGreatPerson } from "../actions/great-people.js";
import { addBelief, foundPantheon, foundReligion } from "../actions/religion.js";
import { setCivic, setResearch } from "../actions/research.js";
import { endTurn } from "../actions/turn.js";
import { moveUnit, startTradeRoute } from "../actions/units.js";
import { registerAction } from "./action.js";
import type { ToolContext } from "./context.js";
import { registerMemoryTools } from "./memory-tools.js";
import { registerStateTools } from "./state-tools.js";
import { registerUnitTools } from "./unit-tools.js";

export const SERVER_NAME = "sentient-systems";

// The tools list them in this order, after unit_action.
const ACTIONS: ActionSpec[] = [
	startTradeRoute,
	setProduction,
	purchase,
	purchaseTile,
	cityAttack,
	siloStrike,
	decideCity,
	setResearch,
	setCivic,
	setPolicies,
	unlockPolicies,
	setGovernment,
	chooseDedications,
	foundPantheon,
	foundReligion,
	addBelief,
	appointGovernor,
	promoteGovernor,
	assignGovernor,
	recruitGreatPerson,
	moveGreatWork,
	chooseArtifact,
	sendEnvoys,
	respondToDeal,
	respondToSession,
	declareWar,
	proposePeace,
	spyMission,
	spyTravel,
	chooseEscapeRoute,
	voteInCongress,
	proposeInCongress,
	endTurn,
];

// HTTP builds a server for each request, so a server holds no state.
export function createServer(context: ToolContext): McpServer {
	const server = new McpServer({ name: SERVER_NAME, version: packageJson.version });

	registerStateTools(server, context);
	registerAction(server, context, moveUnit);
	registerUnitTools(server, context);

	for (const spec of ACTIONS) {
		registerAction(server, context, spec);
	}

	registerMemoryTools(server, context);

	return server;
}
