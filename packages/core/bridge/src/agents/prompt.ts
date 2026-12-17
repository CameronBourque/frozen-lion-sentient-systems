// Prompt: docs/design/agents/prompt.md

import type { Knowledge } from "../knowledge.js";
import type { DecisionRecord, JournalEntry, Memory } from "../memory/store.js";
import { type State, modelState } from "../state/state.js";

export interface AgentProfile {
	personality: string;
	sweatLevel: string;
}

// Until the setup screen has its dropdowns, every agent plays this way.
export const DEFAULT_PROFILE: AgentProfile = { personality: "neutral", sweatLevel: "balanced" };

// journalEntries is the config file's cap on the newest entries.
export interface TurnInput {
	state: State;
	memory: Memory;
	journalEntries: number;
	again: boolean;
	answer?: boolean;
}

// The core mod refuses every other action while a screen waits.
const ANSWER = [
	"It isn't your turn: you ended it, and the other players are taking theirs. Another leader is waiting for your answer, and the game waits with them.",
	"Answer each leader screen in the sessions section with respond_to_session, and each deal in the proposals section with respond_to_deal.",
	"No other action works until then, and there is no end_turn to call. Once nothing waits, the other players go on.",
].join(" ");

// Finding: docs/findings/agent-runs/claude-code-gate.md
const AGAIN = "The game cancelled your end turn, so this is still the same turn. Something changed after you ended it, such as a queued move that stopped short. Resolve the blockers below, and call end_turn again.";

// A part with nothing to say returns undefined and is left out.
const TURN_PARTS: ((input: TurnInput) => string | undefined)[] = [
	({ state, again, answer }) => `# Turn ${state.turn}\n\n${answer === true ? ANSWER : again ? AGAIN : "It's your turn."}`,
	({ memory }) => `## Your plan\n\n${memory.plan === "" ? "You have no plan yet. Make one with update_plan." : memory.plan}`,
	({ memory, journalEntries }) => `## Your journal\n\n${journalText(memory.journal, journalEntries)}`,
	({ state, memory, answer }) => (answer === true ? undefined : decisionsText(memory.decisions, state.turn)),
	({ state, answer }) => (answer === true ? undefined : `## End-turn blockers\n\n${blockersText(state.blockers)}`),
	({ state }) => `## State\n\n${stateText(state)}`,
];

const STATE_PARTS_SEPARATED = new Set(["turn", "blockers"]);

// No state, so the provider's prompt cache keeps it between turns.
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

function decisionsText(decisions: DecisionRecord[], turn: number): string | undefined {
	const lastTurn = Math.max(-1, ...decisions.filter((record) => record.turn < turn).map((record) => record.turn));
	const open = decisions.filter((record) => record.turn === lastTurn && record.result === undefined);

	if (open.length === 0) {
		return undefined;
	}

	const lines = open.map((record) => `- ${record.id}: ${record.decision} Reason: ${record.reason}`);

	return `## Last turn's decisions\n\nRecord the short-term result of each with record_result and its id.\n\n${lines.join("\n")}`;
}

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

function stateText(state: State): string {
	return JSON.stringify(Object.fromEntries(Object.entries(modelState(state)).filter(([field]) => !STATE_PARTS_SEPARATED.has(field))));
}
