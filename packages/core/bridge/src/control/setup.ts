// Builds the setup that runs play, from a front end's choice, with the model
// list fetched here. docs/design/core/bridge-window/setup.md has the design.

import type { AgentRunner } from "../agents/runners/shared.js";
import type { Config, ModelSetting } from "../config.js";
import type { FactsResult } from "../model/model-facts.js";
import type { ProviderDef, RunMode } from "../model/providers/provider.js";
import { type SetupChoice, type SetupProblems, checkSetup, modelOptions } from "../model/setup.js";
import { agentRunner } from "../model/target.js";

// What runs play with: the model with its price, the run mode, and the runner
// built for them.
export interface AppliedSetup {
	model: ModelSetting;
	mode: RunMode | "end-turn-only";
	runner: AgentRunner;
}

// none until a setup is applied, and checking while one is checked or the
// picker asks.
export type SetupState = "none" | "checking" | "applied";

// problems names the field each error is about, when there is one. warnings
// hold what still lets the setup play, such as a model with no price.
export type BuiltSetup =
	| { ok: true; setup: AppliedSetup; warnings: string[] }
	| { ok: false; errors: string[]; problems: SetupProblems; warnings: string[] };

function refused(problems: SetupProblems, warnings: string[] = []): BuiltSetup {
	return { ok: false, errors: Object.values(problems), problems, warnings };
}

// Takes the price from the provider's own list, so the bridge never plays a
// price a front end sent. A provider that isn't ready fetches nothing. The
// choice sets the plan login's sign-in, the plan when it names none, before
// the list, since the list depends on it. A built runner keeps its sign-in,
// so a refused setup leaves the applied one as it was.
export async function buildSetup(config: Config, providers: ProviderDef[], facts: () => Promise<FactsResult>, choice: SetupChoice): Promise<BuiltSetup> {
	const { signIn, ...chosen } = choice;
	const { provider, mode } = chosen;
	const first = checkSetup(config, providers, choice);

	// checkSetup names no provider as a problem too.
	if (provider === "" || Object.keys(first).length > 0) {
		return refused(first);
	}

	providers.find(({ name }) => name === provider)?.modes[mode]?.planLogin?.use(signIn ?? "plan");

	const listed = await modelOptions(config, providers, mode, provider, facts);

	if (!listed.ok) {
		return refused({ id: listed.error }, listed.warnings);
	}

	const problems = checkSetup(config, providers, choice, { models: listed.models });
	const option = listed.models.find(({ id }) => id === chosen.id);

	if (Object.keys(problems).length > 0 || option === undefined) {
		return refused(problems, listed.warnings);
	}

	const model: ModelSetting = { ...chosen, price: option.price };
	const warnings = option.warning === undefined ? listed.warnings : [...listed.warnings, option.warning];
	const built = agentRunner({ ...config, model }, mode, providers);

	return built.ok ? { ok: true, setup: { model, mode, runner: built.runner }, warnings } : { ok: false, errors: [built.error], problems: {}, warnings };
}
