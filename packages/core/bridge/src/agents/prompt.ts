// Builds an agent's prompt: the system prompt once per agent, and a turn
// message each turn. docs/design/agents/prompt.md has the design.

import type { Knowledge } from "../knowledge.js";
import type { DecisionRecord, JournalEntry, Memory } from "../memory/store.js";
import { type State, modelState } from "../state/state.js";

// The names of an agent's personality and sweat level files, without ".md".
export interface AgentProfile {
	personality: string;
	sweatLevel: string;
}

// Until the setup screen has its dropdowns, every agent plays this way.
export const DEFAULT_PROFILE: AgentProfile = { personality: "neutral", sweatLevel: "balanced" };

// What a turn message is built from. journalEntries is the config file's cap
// on the newest entries it holds. again is true when the game cancelled the
// end of the turn and started it again. answer is true for an answer turn,
// when a leader screen waits on the agent outside its turn.
export interface TurnInput {
	state: State;
	memory: Memory;
	journalEntries: number;
	again: boolean;
	answer?: boolean;
}

// An answer turn has no end turn and no blockers, so it ends once nothing
// waits. The core mod refuses every other action while a screen waits.
const ANSWER = [
	"It isn't your turn: you ended it, and the other players are taking theirs. Another leader is waiting for your answer, and the game waits with them.",
	"Answer each leader screen in the sessions section with respond_to_session, and each deal in the proposals section with respond_to_deal.",
	"No other action works until then, and there is no end_turn to call. Once nothing waits, the other players go on.",
].join(" ");

// A model can't tell a turn started again from the next one, and counts every
// later turn one too high. docs/findings/agent-runs/claude-code-gate.md has the
// run.
const AGAIN = "The game cancelled your end turn, so this is still the same turn. Something changed after you ended it, such as a queued move that stopped short. Resolve the blockers below, and call end_turn again.";

// The turn message's parts, in order. A part with nothing to say returns
// undefined, and the message leaves it out.
const TURN_PARTS: ((input: TurnInput) => string | undefined)[] = [
	({ state, again, answer }) => `# Turn ${state.turn}\n\n${answer === true ? ANSWER : again ? AGAIN : "It's your turn."}`,
	({ memory }) => `## Your plan\n\n${memory.plan === "" ? "You have no plan yet. Make one with update_plan." : memory.plan}`,
	({ memory, journalEntries }) => `## Your journal\n\n${journalText(memory.journal, journalEntries)}`,
	({ state, memory, answer }) => (answer === true ? undefined : decisionsText(memory.decisions, state.turn)),
	({ state, answer }) => (answer === true ? undefined : `## End-turn blockers\n\n${blockersText(state.blockers)}`),
	({ state }) => `## State\n\n${stateText(state)}`,
];

// The state fields that have parts of their own.
const STATE_PARTS_SEPARATED = new Set(["turn", "blockers"]);

// The knowledge files in order. It takes no state, so the system prompt stays
// the same between turns and the provider's prompt cache keeps it. A name with
// no file falls back to the default, so a typo doesn't stop the game.
export function systemPrompt(knowledge: Knowledge, profile: AgentProfile): { text: string; warnings: string[] } {
	const warnings: string[] = [];

	const file = (folder: string, name: string, fallback: string): string => {
		if (knowledge.has(`${folder}/${name}.md`)) {
			return `${folder}/${name}.md`;
		}

		warnings.push(`There is no ${folder}/${name}.md, so the agent uses ${fallback}`);

		return `${folder}/${fallback}.md`;
	};

	const files = ["rules/play.md", file("personalities", profile.personality, DEFAULT_PROFILE.personality), file("sweat", profile.sweatLevel, DEFAULT_PROFILE.sweatLevel)];

	return { text: files.flatMap((name) => knowledge.get(name)?.trim() ?? []).join("\n\n"), warnings };
}

export function turnMessage(input: TurnInput): string {
	return TURN_PARTS.flatMap((part) => part(input) ?? []).join("\n\n");
}

// The records from the agent's last turn before this one that have no result
// yet. docs/design/agents/turn-loop/decision-records.md has the design.
function decisionsText(decisions: DecisionRecord[], turn: number): string | undefined {
	const lastTurn = Math.max(-1, ...decisions.filter((record) => record.turn < turn).map((record) => record.turn));
	const open = decisions.filter((record) => record.turn === lastTurn && record.result === undefined);

	if (open.length === 0) {
		return undefined;
	}

	const lines = open.map((record) => `- ${record.id}: ${record.decision} Reason: ${record.reason}`);

	return `## Last turn's decisions\n\nRecord the short-term result of each with record_result and its id.\n\n${lines.join("\n")}`;
}

// The newest entries, oldest first, so they read in the order they happened.
function journalText(journal: JournalEntry[], cap: number): string {
	const newest = cap === 0 ? [] : journal.slice(-cap);

	if (newest.length === 0) {
		return "No entries yet. Add one with add_journal_entry when something happens that a later turn needs to know.";
	}

	const shown = newest.length < journal.length ? `Your newest ${newest.length} of ${journal.length} entries.\n\n` : "";

	return shown + newest.map((entry) => `### Turn ${entry.turn}\n\n${entry.text}`).join("\n\n");
}

function blockersText(blockers: State["blockers"]): string {
	const lines = blockers.list.map(({ type, choice }) => (choice === undefined ? `- ${type}` : `- ${type}, resolved by ${choice} in get_choices`));

	if (blockers.units.length > 0) {
		lines.push(`- Units that need orders: ${blockers.units.join(", ")}`);
	}

	return lines.length > 0 ? lines.join("\n") : "None. End the turn when your other actions are done.";
}

// The state as get_state returns it, without the fields that have parts.
function stateText(state: State): string {
	return JSON.stringify(Object.fromEntries(Object.entries(modelState(state)).filter(([field]) => !STATE_PARTS_SEPARATED.has(field))));
}
