// Builds the setup that runs play, from a front end's choice, with the model
// list fetched for it.
// docs/design/core/bridge-window/control/setup.md has the design.

import type { AgentRunner } from "../agents/runners/shared.js";
import type { Config, ModelSetting } from "../config.js";
import type { FactsResult } from "../model/model-facts.js";
import type { ProviderDef, RunMode } from "../model/providers/provider.js";
import { type SetupChoice, type SetupProblems, resolveChoice } from "../model/setup.js";
import { agentRunner } from "../model/target.js";

// What runs play with: the model with its price, the run mode, and the runner
// built for them.
export interface AppliedSetup {
	model: ModelSetting;
	mode: RunMode | "end-turn-only";
	runner: AgentRunner;
}

// none until a setup is applied, and checking while one is checked.
export type SetupState = "none" | "checking" | "applied";

// problems names the field each error is about, when there is one. warnings
// hold what still lets the setup play, such as a model with no price.
export type BuiltSetup =
	| { ok: true; setup: AppliedSetup; warnings: string[] }
	| { ok: false; errors: string[]; problems: SetupProblems; warnings: string[] };

// The provider builds the runner for the model that resolveChoice checked
// and priced.
export async function buildSetup(config: Config, providers: ProviderDef[], facts: () => Promise<FactsResult>, choice: SetupChoice): Promise<BuiltSetup> {
	const resolved = await resolveChoice(config, providers, facts, choice);

	if (!resolved.ok) {
		return resolved;
	}

	const { model, warnings } = resolved;
	const built = agentRunner({ ...config, model }, model.mode, providers);

	return built.ok ? { ok: true, setup: { model, mode: model.mode, runner: built.runner }, warnings } : { ok: false, errors: [built.error], problems: {}, warnings };
}
