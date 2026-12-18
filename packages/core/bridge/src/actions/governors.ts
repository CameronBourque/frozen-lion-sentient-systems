// Governor actions: docs/design/core/mod/actions/governors.md

import { z } from "zod";
import { action } from "./actions.js";

const APPOINT_GOVERNOR = `Spend a governor title to appoint a governor from get_choices' governors.appoint, such as GOVERNOR_THE_DEFENDER. governors.appoint is there only with a title to spend.`;

const PROMOTE_GOVERNOR = `Spend a governor title on a promotion for an appointed governor, from get_choices' governors.promote, which lists the promotions each can earn now.`;

const ASSIGN_GOVERNOR = `Send an appointed governor to a city from get_choices' governors.assign, by the city's owner and id. The same call places a governor with no city and moves one to another city.

governors.assign lists your cities, then for an Ambassador the city-states you have met, then for a governor that can go abroad the capitals of the players you have met. A city the panel turns off lists the game's reasons as blocked.`;

const GOVERNOR = z.string().describe("The governor's type, such as GOVERNOR_THE_DEFENDER.");

export const appointGovernor = action({
	tool: "appoint_governor",
	description: APPOINT_GOVERNOR,
	input: z.object({ governor: GOVERNOR }),
	lua: "SentientSystems_AppointGovernor",
	args: ({ governor }) => [governor],
});

export const promoteGovernor = action({
	tool: "promote_governor",
	description: PROMOTE_GOVERNOR,
	input: z.object({
		governor: GOVERNOR,
		promotion: z.string().describe("The promotion's type, from governors.promote."),
	}),
	lua: "SentientSystems_PromoteGovernor",
	args: ({ governor, promotion }) => [governor, promotion],
});

export const assignGovernor = action({
	tool: "assign_governor",
	description: ASSIGN_GOVERNOR,
	input: z.object({
		governor: GOVERNOR,
		owner: z.int().describe("The city's owner, from governors.assign."),
		cityID: z.int().describe("The city's id, from governors.assign."),
	}),
	lua: "SentientSystems_AssignGovernor",
	args: ({ governor, owner, cityID }) => [governor, owner, cityID],
});
