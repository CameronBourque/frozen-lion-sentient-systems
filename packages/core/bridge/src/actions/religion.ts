// Religion actions: docs/design/core/mod/actions/religion.md

import { z } from "zod";
import { action } from "./actions.js";

const FOUND_PANTHEON = `Found your pantheon with a belief, a type from get_choices' pantheon, such as BELIEF_RELIGIOUS_SETTLEMENTS, as the pantheon chooser's confirm does.

A refusal names the rule, such as a pantheon you have already or a belief another player took.`;

const FOUND_RELIGION = `Found your religion and add its beliefs, as the religion screen's confirm does. First a great prophet uses unit_action's found_religion on its Holy Site, which earns the belief picks. Then this tool picks the religion, its beliefs, and any name.

religion is a type from get_choices' religion.religions, such as RELIGION_BUDDHISM. beliefs are types from religion.beliefs, as many as religion.picks, with a follower belief first. Give name only for a religion whose customName is true.`;

const ADD_BELIEF = `Add one belief to your founded religion, a type from get_choices' religion.beliefs, which lists beliefs once the religion has a pick left. An apostle's evangelize_belief order earns a pick.`;

const BELIEF = z.string().describe("The belief's type, such as BELIEF_TITHE.");

export const foundPantheon = action({
	tool: "found_pantheon",
	description: FOUND_PANTHEON,
	input: z.object({ belief: BELIEF }),
	lua: "SentientSystems_FoundPantheon",
	args: ({ belief }) => [belief],
});

export const foundReligion = action({
	tool: "found_religion",
	description: FOUND_RELIGION,
	input: z.object({
		religion: z.string().describe("The religion's type, such as RELIGION_BUDDHISM."),
		beliefs: z.array(z.string()).describe("The beliefs' types, a follower belief first."),
		name: z.string().optional().describe("The religion's name, only when its customName is true."),
	}),
	lua: "SentientSystems_FoundReligion",
	args: ({ religion, beliefs, name }) => [religion, beliefs, name],
});

export const addBelief = action({
	tool: "add_belief",
	description: ADD_BELIEF,
	input: z.object({ belief: BELIEF }),
	lua: "SentientSystems_AddBelief",
	args: ({ belief }) => [belief],
});
