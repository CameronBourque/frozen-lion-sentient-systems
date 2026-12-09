// Asks the user for the run mode, the provider, the model, and the effort when
// the bridge starts in a terminal. docs/design/core/run-modes.md and
// docs/design/core/picker.md have the design.

import type { Config, Provider } from "../config.js";
import type { Ask } from "./menu.js";
import type { FactsResult } from "./model-facts.js";
import type { ModeSupport, PlanLogin, ProviderDef, Ready, RunMode, SignInChoice } from "./providers/provider.js";
import { runModeLabel } from "./providers/provider.js";
import { type ModelOption, type RunModeOption, type SetupChoice, checkSetup, modelOptions, setupOptions, signInOptions } from "./setup.js";

// The plan login's sign-in, when the mode has one.
type SignedIn = { ok: true; signIn: SignInChoice | undefined } | { ok: false; reason: string };

export interface PickerIo {
	ask: Ask;
	// providers(), or fakes in tests.
	providers: ProviderDef[];
	facts: () => Promise<FactsResult>;
	warn: (text: string) => void;
	// Says why the picker skipped a menu, for the debug log.
	debug: (event: string, text: string) => void;
}

// The new choice, or the saved one when the user keeps it, or cancelled when
// the user quit or pressed Ctrl+C. The choice has no price, since applying it
// takes the price from the provider's list.
export type PickResult =
	| { result: "picked" | "kept"; choice: SetupChoice }
	| { result: "cancelled" };

interface Offered {
	name: Provider;
	mode: ModeSupport;
	ready: boolean;
	// The provider's name, or its sign-in row when it needs a sign-in.
	label: string;
}

// setupOptions lists every run mode.
function modeOption(config: Config, providers: ProviderDef[], mode: RunMode): RunModeOption {
	return setupOptions(config, providers).find((option) => option.mode === mode) as RunModeOption;
}

// The providers that can play in a run mode. One that signs in is offered
// while signed out too, since picking it signs in.
function offeredProviders(config: Config, providers: ProviderDef[], mode: RunMode): Offered[] {
	return modeOption(config, providers, mode).providers.flatMap<Offered>(({ name, ready, signIn }) => {
		// setupOptions lists only the providers that have the mode.
		const support = providers.find((provider) => provider.name === name)?.modes[mode] as ModeSupport;

		if (ready.ok) {
			return [{ name, mode: support, ready: true, label: name }];
		}

		return signIn === undefined ? [] : [{ name, mode: support, ready: false, label: signIn }];
	});
}

function reasons(readies: Ready[]): string[] {
	return readies.flatMap((ready) => ready.ok ? [] : [ready.reason]);
}

// Why each provider that has a run mode can't play in it.
function notReadyReasons(config: Config, providers: ProviderDef[], mode: RunMode): string[] {
	return reasons(modeOption(config, providers, mode).providers.map(({ ready }) => ready));
}

// Asks one menu, starting on the saved choice, or on the first row when the
// saved choice isn't in the list.
async function askFor<T>(io: PickerIo, title: string, choices: readonly T[], labels: string[], saved: unknown): Promise<T | undefined> {
	const row = await io.ask(title, labels, Math.max(choices.findIndex((choice) => choice === saved), 0));

	return row === undefined ? undefined : choices[row];
}

type AfterFailure = "provider" | "mode" | "use" | "quit";

// After a failed model list, the user decides. The first row is never the
// saved model, so Enter never spends money on a model the user didn't pick.
// Use appears only when the saved model can play in its own run mode, which
// may not be the one that failed.
async function askAfterFailure(io: PickerIo, config: Config, offered: Offered[]): Promise<AfterFailure> {
	const { mode, provider, id } = config.model;
	const savedCanPlay = canPlay(config, io.providers);
	const choices: AfterFailure[] = ["provider", "mode", ...(savedCanPlay ? ["use" as const] : []), "quit"];
	const labels: Record<AfterFailure, string> = {
		provider: offered.length > 1 ? "Pick another provider" : "Try again",
		mode: "Pick another run mode",
		use: `Use ${id} (${provider}, ${runModeLabel(mode)})`,
		quit: "Quit",
	};
	const row = await io.ask("What now?", choices.map((choice) => labels[choice]), 0);

	return row === undefined ? "quit" : choices[row];
}

// Asks for the run mode until the user picks one that a provider has, or
// quits. Quit is the last row, after the modes.
async function askRunMode(config: Config, io: PickerIo): Promise<RunModeOption | undefined> {
	const options = setupOptions(config, io.providers);
	const labels = options.map(({ label, providers }) => providers.length > 0 ? label : `${label} (not available yet)`);
	const row = await io.ask("Run mode", [...labels, "Quit"], 0);

	if (row === undefined || row === options.length) {
		return undefined;
	}

	const chosen = options[row];

	if (chosen.providers.length === 0) {
		io.warn(`${chosen.label} isn't available yet, so pick another run mode`);

		return askRunMode(config, io);
	}

	return chosen;
}

export async function pickModel(config: Config, io: PickerIo): Promise<PickResult> {
	const run = await askRunMode(config, io);

	if (run === undefined) {
		return { result: "cancelled" };
	}

	if (offeredProviders(config, io.providers, run.mode).length === 0) {
		const why = notReadyReasons(config, io.providers, run.mode);

		io.warn(`No provider can play in ${run.label}, so pick another run mode or Quit. ${why.join(". ")}`);

		return pickModel(config, io);
	}

	return pickProvider(config, io, run.mode);
}

// Asks for the provider in a run mode, then its model and effort.
async function pickProvider(config: Config, io: PickerIo, runMode: RunMode): Promise<PickResult> {
	const offered = offeredProviders(config, io.providers, runMode);
	const names = offered.map(({ name }) => name);
	// The menu shows even for one provider when it needs a sign-in, so the
	// browser never opens before the user asks.
	const provider = names.length === 1 && offered[0].ready ? names[0] : await askFor(io, "Provider", names, offered.map(({ label }) => label), config.model.provider);

	if (provider === undefined) {
		return { result: "cancelled" };
	}

	const { mode } = offered[names.indexOf(provider)];
	const signedIn = await mode.signIn?.run();

	if (signedIn?.ok === false) {
		io.warn(signedIn.error);

		return pickAfterFailure(config, io, runMode);
	}

	const chosen = await chooseSignIn(config, io, runMode, provider, mode.planLogin);

	if (chosen === "cancelled") {
		return { result: "cancelled" };
	}

	if (!chosen.ok) {
		io.warn(chosen.reason);

		return pickAfterFailure(config, io, runMode);
	}

	const listed = await modelOptions(config, io.providers, runMode, provider, io.facts);

	for (const warning of listed.warnings) {
		io.warn(warning);
	}

	if (listed.ok) {
		return pickFromList(config, io, { mode: runMode, provider, signIn: chosen.signIn }, listed.models);
	}

	io.warn(listed.error);

	return pickAfterFailure(config, io, runMode);
}

// A mode that can play on a plan's own login or on the provider's API key asks
// which, when both are ready. A mode without a plan login has no sign-in.
async function chooseSignIn(config: Config, io: PickerIo, runMode: RunMode, provider: Provider, login: PlanLogin | undefined): Promise<SignedIn | "cancelled"> {
	if (login === undefined) {
		return { ok: true, signIn: undefined };
	}

	const options = await signInOptions(config, io.providers, runMode, provider);
	const ready = options.filter((option) => option.ready.ok);
	const notReady = reasons(options.map((option) => option.ready));

	if (ready.length === 0) {
		return { ok: false, reason: `${provider} can't sign in. ${notReady.join(". ")}` };
	}

	// Only one is ready here, so the reason is the other one's.
	if (ready.length === 1) {
		io.debug("sign_in_skipped", `Skipped the Sign-in menu: ${notReady[0]}`);
	}

	const choice = ready.length > 1 ? await askFor(io, "Sign-in", ready.map((option) => option.choice), ready.map(({ label }) => label), "plan") : ready[0].choice;

	if (choice === undefined) {
		return "cancelled";
	}

	login.use(choice);

	return { ok: true, signIn: choice };
}

// Asks what now after a failed sign-in or model list, with the providers as
// they are now, since a sign-in may have changed them.
async function pickAfterFailure(config: Config, io: PickerIo, runMode: RunMode): Promise<PickResult> {
	const next = await askAfterFailure(io, config, offeredProviders(config, io.providers, runMode));

	if (next === "provider") {
		return pickProvider(config, io, runMode);
	}

	if (next === "mode") {
		return pickModel(config, io);
	}

	if (next !== "use") {
		return { result: "cancelled" };
	}

	const { mode, provider, id, effort } = config.model;

	return { result: "kept", choice: { mode, provider, id, effort } };
}

// Asks for the model and the effort from a provider's list. Applying the choice
// warns about a model with no price, so the picker doesn't.
async function pickFromList(config: Config, io: PickerIo, picked: Pick<SetupChoice, "mode" | "provider" | "signIn">, models: ModelOption[]): Promise<PickResult> {
	const { provider } = picked;
	const saved = config.model;
	const ids = models.map(({ id }) => id);
	const id = await askFor(io, `${provider} model`, ids, models.map(({ label }) => label), saved.id);

	if (id === undefined) {
		return { result: "cancelled" };
	}

	const chosen = models[ids.indexOf(id)];
	const effort = await askFor(io, "Effort", chosen.efforts.map(({ effort }) => effort), chosen.efforts.map(({ label }) => label), saved.effort);

	if (effort === undefined) {
		return { result: "cancelled" };
	}

	return { result: "picked", choice: { ...picked, id, effort } };
}

// The saved choice can play in its own run mode, with no list to check it by.
function canPlay(config: Config, providers: ProviderDef[]): boolean {
	return Object.keys(checkSetup(config, providers, config.model)).length === 0;
}

// Says why the saved choice can't play in its own run mode, which the bridge
// uses without a terminal, or nothing when it can.
export function savedModelWarning(config: Config, file: string, providers: ProviderDef[]): string | undefined {
	const { mode, provider, id } = config.model;
	const problems = Object.values(checkSetup(config, providers, config.model));

	if (problems.length === 0) {
		return undefined;
	}

	if (provider === "" || id === "") {
		return `No model is picked. Start the bridge in a terminal to pick one, or set model in ${file}`;
	}

	return `${provider} ${id} can't play in ${runModeLabel(mode)} mode: ${problems.join(". ")}. Start the bridge in a terminal to fix it or pick another model`;
}
