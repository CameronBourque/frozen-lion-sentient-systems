// Picker: docs/design/core/picker/menus.md

import type { Config, Provider } from "../config.js";
import type { Ask, AskText } from "./menu.js";
import type { ModeSupport, PlanLogin, ProviderDef, Ready, SignInChoice } from "./providers/provider.js";
import { type RunMode, runModeLabel } from "./run-modes.js";
import { type ModelList, type ModelOption, type RunModeOption, type SetupChoice, checkSetup, setupOptions, signInOptions } from "./setup.js";

// onKey: the choice plays on the API key; needsKey: that key is missing.
type SignedIn = { ok: true; signIn: SignInChoice | undefined; asked: boolean; onKey: boolean; needsKey: boolean } | { ok: false; reason: string };

export interface PickerIo {
	ask: Ask;
	askText: AskText;
	setApiKey: (provider: Provider, key: string) => Promise<{ ok: true } | { ok: false; errors: string[] }>;
	providers: ProviderDef[];
	listModels: ModelList;
	signIn: (provider: Provider) => Promise<{ ok: boolean }>;
	setKeepSignIn: (keep: boolean) => void;
	warn: (text: string) => void;
	debug: (event: string, text: string) => void;
}

// No price, since applying the choice takes it from the provider's list.
export type PickResult =
	| { result: "picked" | "kept"; choice: SetupChoice }
	| { result: "cancelled" }
	| { result: "interrupted" };

// leave is Quit at launch, or Back where leaving keeps the setup.
export interface PickOptions {
	from: SetupChoice;
	leave: "quit" | "back";
}

interface Picking extends PickOptions {
	config: Config;
	io: PickerIo;
}

const LEAVE_LABELS: Record<PickOptions["leave"], string> = { quit: "Quit", back: "Back" };

const KEEP_QUESTION = "Keep me signed in on this computer?";
const KEEP_LABELS = ["Yes, keep me signed in", "No, sign in on each start"];

const CANCELLED: PickResult = { result: "cancelled" };
const INTERRUPTED: PickResult = { result: "interrupted" };

interface Offered {
	name: Provider;
	mode: ModeSupport;
	ready: boolean;
	label: string;
}

// setupOptions lists every run mode.
function modeOption(config: Config, providers: ProviderDef[], mode: RunMode): RunModeOption {
	return setupOptions(config, providers).find((option) => option.mode === mode) as RunModeOption;
}

function offeredProviders(config: Config, providers: ProviderDef[], mode: RunMode): Offered[] {
	return modeOption(config, providers, mode).providers.flatMap<Offered>(({ name, ready, signIn }) => {
		// setupOptions lists only the providers that have the mode.
		const support = providers.find((provider) => provider.name === name)?.modes[mode] as ModeSupport;

		if (ready.ok || mode === "api-key") {
			return [{ name, mode: support, ready: ready.ok, label: name }];
		}

		return signIn === undefined ? [] : [{ name, mode: support, ready: false, label: signIn }];
	});
}

function reasons(readies: Ready[]): string[] {
	return readies.flatMap((ready) => ready.ok ? [] : [ready.reason]);
}

function notReadyReasons(config: Config, providers: ProviderDef[], mode: RunMode): string[] {
	return reasons(modeOption(config, providers, mode).providers.map(({ ready }) => ready));
}

const BACK = Symbol("back");

const FAILED = Symbol("failed");

interface KeyFailed {
	provider: Provider;
	keyFailed: SignInChoice | undefined;
}

// Esc goes back with no row of its own; undefined is Ctrl+C.
async function askFor<T>(io: PickerIo, title: string, choices: readonly T[], labels: string[], from: unknown): Promise<T | typeof BACK | undefined> {
	const row = await io.ask(title, labels, Math.max(choices.findIndex((choice) => choice === from), 0), labels.length);

	if (row === undefined) {
		return undefined;
	}

	return row === labels.length ? BACK : choices[row];
}

// Esc does nothing beside Quit, so a stray Esc never quits the bridge.
async function askLeaving(picking: Picking, title: string, labels: string[], start: number): Promise<number | "leave" | "interrupted"> {
	const leaveRow = labels.length;
	const row = await picking.io.ask(title, [...labels, LEAVE_LABELS[picking.leave]], start, picking.leave === "back" ? leaveRow : undefined);

	if (row === undefined) {
		return "interrupted";
	}

	return row === leaveRow ? "leave" : row;
}

type AfterFailure = "key" | "provider" | "mode" | "use";

// The first row is never from, so Enter never plays a model not picked.
async function askAfterFailure(picking: Picking, offered: Offered[], onKey: boolean): Promise<AfterFailure | "leave" | "interrupted"> {
	const { config, io, from: { mode, provider, id } } = picking;
	const fromCanPlay = Object.keys(checkSetup(config, io.providers, picking.from)).length === 0;
	const choices: AfterFailure[] = [...(onKey ? ["key" as const] : []), "provider", "mode", ...(fromCanPlay ? ["use" as const] : [])];
	const labels: Record<AfterFailure, string> = {
		key: "Enter another key",
		provider: offered.length > 1 ? "Pick another provider" : "Try again",
		mode: "Pick another run mode",
		use: `Use ${id} (${provider}, ${runModeLabel(mode)})`,
	};
	const row = await askLeaving(picking, "What now?", choices.map((choice) => labels[choice]), 0);

	return typeof row === "number" ? choices[row] : row;
}

async function askRunMode(picking: Picking, from: RunMode): Promise<RunModeOption | "leave" | "interrupted"> {
	const { config, io } = picking;
	const options = setupOptions(config, io.providers);
	const labels = options.map(({ label, providers }) => providers.length > 0 ? label : `${label} (not available yet)`);
	const start = Math.max(options.findIndex(({ mode }) => mode === from), 0);
	const row = await askLeaving(picking, "Run mode", labels, start);

	if (typeof row !== "number") {
		return row;
	}

	const chosen = options[row];

	if (chosen.providers.length === 0) {
		io.warn(`${chosen.label} isn't available yet, so pick another run mode`);

		return askRunMode(picking, chosen.mode);
	}

	return chosen;
}

const LEFT: Record<"leave" | "interrupted", PickResult> = { leave: CANCELLED, interrupted: INTERRUPTED };

export function pickModel(config: Config, io: PickerIo, { from = config.model, leave = "quit" }: Partial<PickOptions> = {}): Promise<PickResult> {
	return pickRunMode({ config, io, from, leave });
}

async function pickRunMode(picking: Picking): Promise<PickResult> {
	const { config, io } = picking;
	let from = picking.from.mode;

	for (;;) {
		const run = await askRunMode(picking, from);

		if (typeof run === "string") {
			return LEFT[run];
		}

		from = run.mode;

		if (offeredProviders(config, io.providers, run.mode).length === 0) {
			const why = notReadyReasons(config, io.providers, run.mode);

			io.warn(`No provider can play in ${run.label}, so pick another run mode or ${LEAVE_LABELS[picking.leave]}. ${why.join(". ")}`);
			continue;
		}

		const picked = await pickProvider(picking, run.mode);

		if (picked !== BACK) {
			return picked;
		}
	}
}

// With no answer saved, it starts on No, as the window's checkbox does.
async function signInTo({ config, io }: Picking, provider: Provider, signedIn: boolean): Promise<{ ok: boolean } | typeof BACK | "interrupted"> {
	const saved = config.keepPlanSignIn === true;
	const asks = !signedIn || config.keepPlanSignIn === "";
	const keep = asks ? await askFor(io, KEEP_QUESTION, [true, false], KEEP_LABELS, saved) : saved;

	if (keep === undefined) {
		return "interrupted";
	}

	if (keep === BACK) {
		return BACK;
	}

	if (asks) {
		io.setKeepSignIn(keep);
	}

	return io.signIn(provider);
}

// Read the providers each time: a sign-in or a key may have changed them.
async function pickProvider(picking: Picking, runMode: RunMode): Promise<PickResult | typeof BACK> {
	const { config, io } = picking;
	let from = picking.from.provider;
	let again: KeyFailed | undefined;

	for (;;) {
		const offered = offeredProviders(config, io.providers, runMode);
		const names = offered.map(({ name }) => name);
		// Shows for one provider too when it needs a sign-in or a key.
		const asks = names.length !== 1 || !offered[0].ready;
		const provider = again !== undefined ? again.provider : asks ? await askFor(io, "Provider", names, offered.map(({ label }) => label), from) : names[0];

		if (provider === undefined) {
			return INTERRUPTED;
		}

		if (provider === BACK) {
			return BACK;
		}

		from = provider;

		const picked = await pickSignedIn(picking, runMode, offered[names.indexOf(provider)], again);

		again = undefined;

		if (picked === BACK && asks) {
			continue;
		}

		const keyFailed = typeof picked === "object" && "keyFailed" in picked;

		if (picked !== FAILED && !keyFailed) {
			return picked;
		}

		const next = await askAfterFailure(picking, offeredProviders(config, io.providers, runMode), keyFailed);

		if (next === "key") {
			again = picked as KeyFailed;
			continue;
		}

		if (next === "provider") {
			continue;
		}

		if (next === "mode") {
			return BACK;
		}

		return next === "use" ? keptFrom(picking) : LEFT[next];
	}
}

function keptFrom({ from: { mode, provider, id, effort } }: Picking): PickResult {
	return { result: "kept", choice: { mode, provider, id, effort } };
}

// Back from the first menu here passes the keep question; it already ran.
async function pickSignedIn(picking: Picking, runMode: RunMode, { name: provider, mode, ready }: Offered, again?: KeyFailed): Promise<PickResult | typeof BACK | typeof FAILED | KeyFailed> {
	const { config, io } = picking;
	let rekey = again;

	if (mode.signIn !== undefined && rekey === undefined) {
		const signedIn = await signInTo(picking, provider, ready);

		if (signedIn === "interrupted") {
			return INTERRUPTED;
		}

		if (signedIn === BACK || !signedIn.ok) {
			return signedIn === BACK ? BACK : FAILED;
		}
	}

	for (;;) {
		const chosen: SignedIn | typeof BACK | "interrupted" = rekey === undefined
			? await chooseSignIn(config, io, runMode, provider, mode.planLogin, ready)
			: { ok: true, signIn: rekey.keyFailed, asked: false, onKey: true, needsKey: true };

		rekey = undefined;

		if (chosen === "interrupted" || chosen === BACK) {
			return chosen === BACK ? BACK : INTERRUPTED;
		}

		if (!chosen.ok) {
			io.warn(chosen.reason);

			return FAILED;
		}

		if (chosen.needsKey) {
			const keyed = await askKey(io, provider);

			if (keyed === "interrupted") {
				return INTERRUPTED;
			}

			if (keyed === BACK) {
				if (chosen.asked) {
					continue;
				}

				return BACK;
			}
		}

		const listed = await io.listModels({ mode: runMode, provider, signIn: chosen.signIn });

		if (!listed.ok) {
			io.warn(listed.error);

			return chosen.onKey ? { provider, keyFailed: chosen.signIn } : FAILED;
		}

		const picked = await pickFromList(picking, { mode: runMode, provider, signIn: chosen.signIn }, listed.models);

		if (picked !== BACK || !chosen.asked) {
			return picked;
		}
	}
}

async function askKey(io: PickerIo, provider: Provider): Promise<true | typeof BACK | "interrupted"> {
	let warning: string | undefined;

	for (;;) {
		const answer = await io.askText(`Paste the API key for ${provider}`, { warning, masked: true });

		if (answer === undefined || answer === "back") {
			return answer === "back" ? BACK : "interrupted";
		}

		const held = await io.setApiKey(provider, answer.text);

		if (held.ok) {
			return true;
		}

		warning = held.errors.join(". ");
	}
}

// asked says whether the Sign-in menu showed, so Esc can return to it.
async function chooseSignIn(config: Config, io: PickerIo, runMode: RunMode, provider: Provider, login: PlanLogin | undefined, ready: boolean): Promise<SignedIn | typeof BACK | "interrupted"> {
	if (login === undefined) {
		const onKey = runMode === "api-key";

		return { ok: true, signIn: undefined, asked: false, onKey, needsKey: onKey && !ready };
	}

	const hasKeyMode = io.providers.find(({ name }) => name === provider)?.modes["api-key"] !== undefined;
	const options = await signInOptions(config, io.providers, runMode, provider);
	const usable = options.filter((option) => option.ready.ok || (option.choice === "api-key" && hasKeyMode));
	const notUsable = reasons(options.filter((option) => !usable.includes(option)).map((option) => option.ready));

	if (usable.length === 0) {
		return { ok: false, reason: `${provider} can't sign in. ${notUsable.join(". ")}` };
	}

	const signedIn = ({ choice, ready: { ok } }: typeof options[number], asked: boolean): SignedIn => ({ ok: true, signIn: choice, asked, onKey: choice === "api-key", needsKey: !ok });

	// Only one can be used, so the reason is the other one's.
	if (usable.length === 1) {
		io.debug("sign_in_skipped", `Skipped the Sign-in menu: ${notUsable[0]}`);

		return signedIn(usable[0], false);
	}

	const choice = await askFor(io, "Sign-in", usable.map((option) => option.choice), usable.map(({ label }) => label), "plan");

	if (choice === undefined) {
		return "interrupted";
	}

	return choice === BACK ? BACK : signedIn(usable.find((option) => option.choice === choice) as typeof options[number], true);
}

// Applying warns about a model with no price, so the picker doesn't.
async function pickFromList({ io, from }: Picking, picked: Pick<SetupChoice, "mode" | "provider" | "signIn">, models: ModelOption[]): Promise<PickResult | typeof BACK> {
	const { provider } = picked;
	const ids = models.map(({ id }) => id);
	let fromId = from.id;

	for (;;) {
		const id = await askFor(io, `${provider} model`, ids, models.map(({ label }) => label), fromId);

		if (id === undefined || id === BACK) {
			return id === BACK ? BACK : INTERRUPTED;
		}

		fromId = id;

		const chosen = models[ids.indexOf(id)];
		const effort = await askFor(io, "Effort", chosen.efforts.map(({ effort }) => effort), chosen.efforts.map(({ label }) => label), from.effort);

		if (effort === undefined) {
			return INTERRUPTED;
		}

		if (effort !== BACK) {
			return { result: "picked", choice: { ...picked, id, effort } };
		}
	}
}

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
