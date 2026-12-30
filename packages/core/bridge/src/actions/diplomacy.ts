// Diplomacy actions: docs/design/core/mod/actions/deals.md

import { z } from "zod";
import { action } from "./actions.js";
import { waitForPeace } from "./deals.js";

const SEND_ENVOYS = `Send envoys to a city-state, a player id from get_choices' envoys.cityStates, as the City-States screen does. count is 1 when left out, and at most envoys.tokens.

The envoy blocker stays up until you send every envoy. To keep some for later, end the turn with force.`;

const RESPOND_TO_DEAL = `Accept or reject the deal another player has put to you, from get_state's proposals, by the player in from. The answer covers the whole deal, and the session then closes. A deal whose valid is false can only be rejected.

Read asks and offers before you accept. Accepting a deal with a joint war declares that war.`;

const RESPOND_TO_SESSION = `Answer a leader screen another player has open with you, other than a deal, from get_state's sessions, such as a request, a promise, or a first meeting. option is the key of one of its options, such as CHOICE_POSITIVE. CHOICE_EXIT is the goodbye and closes the session.

The session may go on with another statement, which the next get_state lists. An open session stops end_turn, so answer each one.`;

const DECLARE_WAR = `Declare a war on a major civilization or a city-state you have met. get_state's diplomacy lists the kinds of war you can declare on each player now in wars, with the grievances each one costs. A city-state takes only a SURPRISE_WAR, while its canDeclareWar is there.

A refusal says everything the war is missing, such as a civic, a denouncement, or the answer to a deal that waits. It also gives the kind's special condition when the game hasn't checked it yet, so compare that with your state before you denounce anyone.

Moves and attacks never declare war on their own, so declare it first. The war begins at once, so you can attack in the same turn.`;

const DENOUNCE = `Denounce a major civilization you have met. It gives that player 25 grievances against you with Gathering Storm, and opens the wars that need a denouncement.

Most of them open after a wait, and a PROTECTORATE_WAR or a GOLDEN_AGE_WAR at once. The length of the wait can vary, so read the turns left from turnsUntilWars in get_state's diplomacy, under denounced.

When the result says it is held, it goes out at the end of the round, and the wait starts then. Your next turn's state shows it.

You can't denounce a player at war with you, a friend, or an ally. When that player has denounced you, you need no denouncement of your own.`;

const PROPOSE_PEACE = `Propose peace to a major civilization or a city-state you are at war with, then wait up to 5 seconds for the answer. Ok means peace is in place, unless the result says the proposal is held.

A held proposal has no answer yet. Your next turn's state shows whether the war is over.

A refusal gives the game's reasons when peace isn't allowed yet, such as the turns to wait after a war is declared, or says the war goes on, which is how an AI's no shows. The game may add what a peace needs, such as an occupied city ceded back.`;

const OTHER_PLAYER = z.int().describe("The other player's id.");

export const sendEnvoys = action({
	tool: "send_envoys",
	description: SEND_ENVOYS,
	input: z.object({
		cityState: z.int().describe("The city-state's player id."),
		count: z.int().min(1).optional().describe("How many envoys, 1 when left out."),
	}),
	lua: "SentientSystems_SendEnvoys",
	args: ({ cityState, count }) => [cityState, count ?? 1],
});

export const respondToDeal = action({
	tool: "respond_to_deal",
	description: RESPOND_TO_DEAL,
	input: z.object({
		player: OTHER_PLAYER.describe("The player who proposed the deal, from in proposals."),
		accept: z.boolean(),
	}),
	lua: "SentientSystems_RespondToDeal",
	args: ({ player, accept }) => [player, accept],
});

export const respondToSession = action({
	tool: "respond_to_session",
	description: RESPOND_TO_SESSION,
	input: z.object({
		player: OTHER_PLAYER.describe("The player with the session open, from in sessions."),
		option: z.string().describe("An option's key, such as CHOICE_POSITIVE or CHOICE_EXIT."),
	}),
	lua: "SentientSystems_RespondToSession",
	args: ({ player, option }) => [player, option],
});

export const declareWar = action({
	tool: "declare_war",
	description: DECLARE_WAR,
	input: z.object({
		player: OTHER_PLAYER,
		type: z.string().describe("The kind of war, such as SURPRISE_WAR or FORMAL_WAR."),
	}),
	lua: "SentientSystems_DeclareWar",
	args: ({ player, type }) => [player, type],
});

export const denounce = action({
	tool: "denounce",
	description: DENOUNCE,
	input: z.object({ player: OTHER_PLAYER }),
	lua: "SentientSystems_Denounce",
	args: ({ player }) => [player],
});

export const proposePeace = action({
	tool: "propose_peace",
	description: PROPOSE_PEACE,
	input: z.object({ player: OTHER_PLAYER }),
	calls: ["SentientSystems_ProposePeace", "SentientSystems_GetPeaceResult"],
	run: (client, playerID, { player }) => waitForPeace(client, playerID, player),
});
