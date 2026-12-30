// Schema: docs/findings/state/diplomacy.md

import { z } from "zod";

const SIDES = z.object({ mine: z.boolean(), theirs: z.boolean() });

export const DIPLOMACY = z.array(z.object({
	player: z.number(),
	atWar: z.boolean(),
	state: z.string().optional().describe(
		"How they see the player, a DIPLO_STATE_ type such as DIPLO_STATE_FRIENDLY. Left out for a human player and, once agents exist, for an agent.",
	),
	wars: z.array(z.object({
		type: z.string().describe("Such as SURPRISE_WAR or FORMAL_WAR."),
		grievances: z.number().optional().describe("What they would get against the player. Their friends and allies get some too. Left out without Gathering Storm."),
	})).optional().describe("The kinds of war the player can declare on them now. Left out when there are none."),
	denounced: z.object({
		mine: z.literal(true).optional().describe("There when the player denounced them."),
		theirs: z.literal(true).optional().describe("There when they denounced the player."),
		turnsUntilWars: z.number().optional().describe(
			"The turns left before the player's denouncement opens the kinds of war that wait for it, such as FORMAL_WAR. Each can still need more, such as a civic. Left out when the wait is over, or when they denounced the player, which needs no wait.",
		),
	}).optional().describe("The denouncements that still count. Left out when there are none."),
	dealWaitsFor: z.number().optional().describe(
		"The player who has to answer a deal that waits between the two. Neither can declare war on the other or denounce them until then.",
	),
	turnsLeft: z.number().optional().describe("Of a declared friendship or a denouncement."),
	access: z.object({ level: z.number(), name: z.string() }),
	government: z.string().optional().describe("Or anarchyTurns, while they are in anarchy."),
	anarchyTurns: z.number().optional(),
	agreements: z.object({
		delegation: SIDES,
		embassy: SIDES,
		openBorders: z.object({ received: z.boolean(), given: z.boolean() }),
		defensivePact: z.boolean(),
		researchAgreement: z.string().optional().describe("A tech type."),
		jointWar: z.boolean(),
	}),
	relationship: z.object({
		reasons: z.array(z.object({
			score: z.number(),
			text: z.string().optional(),
			unknown: z.literal(true).optional(),
		})).describe("Best first."),
	}).optional().describe("Left out for a player that is not human or an agent."),
	agendas: z.object({
		list: z.array(z.object({ type: z.string(), name: z.string(), description: z.string() })).describe(
			"The historical agenda first, then the random ones when the access level shows them.",
		),
		hidden: z.number().describe("The number of random agendas that the access level doesn't show."),
	}).optional().describe("Left out for a player that is not human or an agent."),
	grievances: z.object({
		balance: z.number().describe("Positive when the player has grievances against them."),
		perTurn: z.number(),
		log: z.array(z.object({
			turn: z.number(),
			from: z.number(),
			against: z.number(),
			amount: z.number(),
			text: z.string().optional(),
		})).describe("By turn."),
	}).optional().describe("Left out without Gathering Storm."),
	others: z.array(z.object({
		player: z.number().optional(),
		unmet: z.literal(true).optional().describe("There in place of player for one that the player whose state this is hasn't met."),
		state: z.string(),
	})).optional().describe(
		"How each other player this one has met sees this one. Left out for neutral ones and when there are none.",
	),
	alliance: z.object({
		level: z.number(),
		max: z.literal(true).optional().describe("There at the highest level, in place of the points."),
		points: z.number().optional(),
		pointsNeeded: z.number().optional(),
		type: z.string().optional().describe("There, with the next two, while allied."),
		pointsPerTurn: z.number().optional(),
		turnsUntilExpiration: z.number().optional(),
	}).optional().describe("Left out without Rise and Fall."),
	messages: z.array(z.object({
		turn: z.number(),
		statement: z.string().describe("A statement type, such as DIPLOMATIC_KUDO or DENOUNCE."),
		text: z.string().optional().describe("What the leader said."),
		reason: z.string().optional().describe("The reason the leader screen shows under the text, with the agenda."),
	})).optional().describe(
		"What they said in a leader screen that offered only a goodbye, which the core mod closed. From the previous turn and this one, oldest first. Lost when the game loads.",
	),
}).describe("One met player, in ID order."));
