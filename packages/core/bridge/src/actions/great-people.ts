// Great people and works actions: docs/design/core/mod/actions/great-people.md

import { z } from "zod";
import { action, orders } from "./actions.js";

const RECRUIT_GREAT_PERSON = `Act on a great person on the Great People screen, a type such as GREAT_PERSON_INDIVIDUAL_ARYABHATA. A refusal gives the screen's Cannot Recruit text, or the cost and your points.`;

const MOVE_GREAT_WORK = `Move one of your great works to a slot, as the Great Works screen does. A move into a filled slot swaps the two works.

Take the cityID, building, and slot from a move that get_great_work_moves gives for the work. A refusal names why, such as a work that is locked or a slot that doesn't take its kind.`;

const CHOOSE_ARTIFACT = `Choose whose artifact your digging archaeologist uncovers, a player from the options of get_choices' artifacts.`;

export const recruitGreatPerson = orders({
	tool: "recruit_great_person",
	intro: RECRUIT_GREAT_PERSON,
	key: "action",
	fields: z.object({
		greatPerson: z.string().describe("The great person's type, such as GREAT_PERSON_INDIVIDUAL_ARYABHATA."),
		yield: z.enum(["gold", "faith"]).optional().describe("For patronize."),
	}),
	defaultRow: "recruit",
	rows: {
		recruit: {
			description: "recruit with your points, a great person from get_choices' greatPeople.",
			lua: "SentientSystems_RecruitGreatPerson",
			args: ({ greatPerson }) => [greatPerson],
		},
		pass: {
			description: "pass on a great person from greatPeople.",
			lua: "SentientSystems_PassGreatPerson",
			args: ({ greatPerson }) => [greatPerson],
		},
		patronize: {
			description: "recruit with gold or faith in yield, when get_state's greatPeople entry has patronage with can true for that yield.",
			lua: "SentientSystems_PatronizeGreatPerson",
			args: ({ greatPerson, yield: yieldKey }) => [greatPerson, yieldKey],
			refuse: ({ yield: yieldKey }) => yieldKey === undefined ? "Give patronize a yield, gold or faith." : undefined,
		},
	},
});

export const moveGreatWork = action({
	tool: "move_great_work",
	description: MOVE_GREAT_WORK,
	input: z.object({
		workIndex: z.int().describe("The work's index, from get_state's greatWorks."),
		cityID: z.int().describe("The slot's city id, from get_great_work_moves."),
		building: z.string().describe("The slot's building, such as BUILDING_MUSEUM_ART."),
		slot: z.int().describe("The slot's index in its building."),
	}),
	lua: "SentientSystems_MoveGreatWork",
	args: ({ workIndex, cityID, building, slot }) => [workIndex, cityID, building, slot],
});

export const chooseArtifact = action({
	tool: "choose_artifact",
	description: CHOOSE_ARTIFACT,
	input: z.object({
		player: z.int().describe("The player, from the artifact's options."),
	}),
	lua: "SentientSystems_ChooseArtifact",
	args: ({ player }) => [player],
});
