// Government: docs/design/core/mod/actions/government.md

import { z } from "zod";
import { action } from "./actions.js";

const SET_POLICIES = `Set the policy in every slot of your government, as the government screen's confirm does. slots lists every slot of get_choices' government by its number, from 0, with a policy type or null for an empty slot. A slot left out is refused, so no slot is emptied by mistake.

A policy is the type of one in get_choices' policies, or of one already in a slot, which can stay or move. You can change them when policies.canChange is true. A refusal names the rule, or the slot and policy that don't fit.`;

const UNLOCK_POLICIES = `Pay the cost of the unlock in get_choices' policies and governments, as the unlock button does. It lets you change policies and the government on a turn with no civic completed. A refusal says why, such as a cost you can't afford.`;

const SET_GOVERNMENT = `Change your government to a type from get_choices' governments, such as GOVERNMENT_AUTOCRACY, as the government screen's confirm does. A government with anarchy turns starts after them.

You can change it when governments.canChange is true. A refusal names the rule, such as a change made this turn already, or a turn with no civic completed, which points at the unlock when governments shows one.`;

export const setPolicies = action({
	tool: "set_policies",
	description: SET_POLICIES,
	input: z.object({
		slots: z.array(z.string().nullable()).describe("A policy type, such as POLICY_DISCIPLINE, or null, for each slot from 0."),
	}),
	lua: "SentientSystems_SetPolicies",
	// Slots count from 0, and false empties a slot, since nil would skip it.
	args: ({ slots }) => [Object.fromEntries(slots.map((policy, slot) => [slot, policy ?? false]))],
});

export const unlockPolicies = action({
	tool: "unlock_policies",
	description: UNLOCK_POLICIES,
	input: z.object({}),
	lua: "SentientSystems_UnlockPolicies",
});

export const setGovernment = action({
	tool: "set_government",
	description: SET_GOVERNMENT,
	input: z.object({
		government: z.string().describe("The government's type, such as GOVERNMENT_AUTOCRACY."),
	}),
	lua: "SentientSystems_SetGovernment",
	args: ({ government }) => [government],
});
