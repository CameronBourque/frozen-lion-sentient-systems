// The runner for --end-turn-only: it calls no model, and ends each turn with
// force through the end_turn tool, as a model would. Live checks of the turn
// loop and the metrics use it, so they spend no tokens.

import { callTool } from "../../mcp/in-process.js";
import { type AgentRunner, type TurnEnd, type TurnRun, afterCall, beforeCall, startRun } from "./shared.js";

const END_TURN = "end_turn";

// The narrator panel shows it, as it shows a model's reason.
const END_TURN_ONLY_REASON = "Ending the turn with no model, for a test run.";

export function endTurnOnlyRunner(): AgentRunner {
	return {
		runTurn: async ({ agent, context }, signal) => {
			const run = startRun(agent, context, signal);
			const end = beforeCall(run) ?? await forceEndTurn(run);

			return { end, spend: run.tally.spend };
		},
	};
}

// A forced end turn that fails, such as while a diplomacy session is open,
// stops the turn, and the game waits.
async function forceEndTurn(run: TurnRun): Promise<TurnEnd> {
	const input = { force: true, reason: END_TURN_ONLY_REASON };
	const output = await callTool(run.agent.tools, END_TURN, input);

	return await afterCall(run, END_TURN, input, output) ?? { failed: `The forced end turn failed: ${output.text}`, stopRun: false };
}
