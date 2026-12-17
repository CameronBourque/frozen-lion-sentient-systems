// Applied setup: docs/design/core/bridge-window/control/setup.md#applied-setup

import type { AgentRunner } from "../agents/runners/shared.js";
import type { Config, ModelSetting } from "../config.js";
import type { ProviderDef } from "../model/providers/provider.js";
import type { RunMode } from "../model/run-modes.js";
import { type ModelList, type SetupChoice, type SetupProblems, resolveChoice } from "../model/setup.js";
import { agentRunner } from "../model/target.js";

export interface AppliedSetup {
	model: ModelSetting;
	mode: RunMode | "end-turn-only";
	runner: AgentRunner;
}

export type SetupState = "none" | "checking" | "applied";

export type BuiltSetup =
	| { ok: true; setup: AppliedSetup; warnings: string[] }
	| { ok: false; errors: string[]; problems: SetupProblems; warnings: string[] };

export async function buildSetup(config: Config, providers: ProviderDef[], list: ModelList, choice: SetupChoice): Promise<BuiltSetup> {
	const resolved = await resolveChoice(config, providers, list, choice);

	if (!resolved.ok) {
		return resolved;
	}

	const { model, warnings } = resolved;
	const built = agentRunner({ ...config, model }, model.mode, providers);

	return built.ok ? { ok: true, setup: { model, mode: model.mode, runner: built.runner }, warnings } : { ok: false, errors: [built.error], problems: {}, warnings };
}
