// Asks for the run mode, the provider, the model, and the effort, at launch
// in a terminal and from the console. docs/design/core/picker/menus.md and
// docs/design/core/run-modes/run-mode-menu.md have the design.

import type { Config, Provider } from "../config.js";
import type { Ask, AskText } from "./menu.js";
import type { ModeSupport, PlanLogin, ProviderDef, Ready, SignInChoice } from "./providers/provider.js";
import { type RunMode, runModeLabel } from "./run-modes.js";
import { type ModelList, type ModelOption, type RunModeOption, type SetupChoice, checkSetup, setupOptions, signInOptions } from "./setup.js";

// The plan login's sign-in, when the mode has one, and whether the Sign-in
// menu asked for it. onKey says whether the choice plays on the provider's
// API key, and needsKey whether that key is missing.
type SignedIn = { ok: true; signIn: SignInChoice | undefined; asked: boolean; onKey: boolean; needsKey: boolean } | { ok: false; reason: string };

export interface PickerIo {
	ask: Ask;
	// Asks for an API key, masked.
	askText: AskText;
	// The control layer's setApiKey, which holds the key until a saved setup
	// writes it to the config file.
	setApiKey: (provider: Provider, key: string) => { ok: true } | { ok: false; errors: string[] };
	// providers(), or fakes in tests.
	providers: ProviderDef[];
	// The control layer's modelOptions, which logs the list's warnings and
	// keeps the list for the setup that applies the pick.
	listModels: ModelList;
	// The control layer's signIn, which signs in to the plan and logs why a
	// sign-in failed, and its setKeepSignIn, which saves the keep answer and
	// moves the plan's tokens on or off the disk.
	signIn: (provider: Provider) => Promise<{ ok: boolean }>;
	setKeepSignIn: (keep: boolean) => void;
	warn: (text: string) => void;
	// Says why the picker skipped a menu, for the debug log.
	debug: (event: string, text: string) => void;
}

// The new choice, or the one it started from when the user keeps it. cancelled
// when the user chose Quit or Back, and interrupted on Ctrl+C. The choice has
// no price, since applying it takes the price from the provider's list.
export type PickResult =
	| { result: "picked" | "kept"; choice: SetupChoice }
	| { result: "cancelled" }
	| { result: "interrupted" };

// from is the choice each menu starts on and Use keeps, the saved model by
// default. leave names the row that leaves the picker: Quit at launch, or
// Back, which Esc chooses too, where leaving keeps the setup.
export interface PickOptions {
	from: SetupChoice;
	leave: "quit" | "back";
}

// One pick: config is the config file's, whose saved prices the model list
// reads.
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
	// The provider's name, or its sign-in row when it needs a sign-in.
	label: string;
}

// setupOptions lists every run mode.
function modeOption(config: Config, providers: ProviderDef[], mode: RunMode): RunModeOption {
	return setupOptions(config, providers).find((option) => option.mode === mode) as RunModeOption;
}

// The providers that can play in a run mode. One that signs in is offered
// while signed out too, since picking it signs in, and in API key mode every
// provider is, since picking one with no key asks for it.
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

// Why each provider that has a run mode can't play in it.
function notReadyReasons(config: Config, providers: ProviderDef[], mode: RunMode): string[] {
	return reasons(modeOption(config, providers, mode).providers.map(({ ready }) => ready));
}

// Esc in a menu after the first, which goes back to the menu before it.
const BACK = Symbol("back");

// A sign-in or a model list that failed, after which the user decides.
const FAILED = Symbol("failed");

// A model list that failed on the provider's API key, after which the user
// can enter another key for the same provider and sign-in.
interface KeyFailed {
	provider: Provider;
	keyFailed: SignInChoice | undefined;
}

// Asks one menu, starting on the given choice, or on the first row when the
// choice isn't in the list. Esc goes back, with no row of its own, so the menu
// keeps its rows. Undefined is Ctrl+C.
async function askFor<T>(io: PickerIo, title: string, choices: readonly T[], labels: string[], from: unknown): Promise<T | typeof BACK | undefined> {
	const row = await io.ask(title, labels, Math.max(choices.findIndex((choice) => choice === from), 0), labels.length);

	if (row === undefined) {
		return undefined;
	}

	return row === labels.length ? BACK : choices[row];
}

// Asks a menu whose last row leaves the picker. Esc chooses Back, and does
// nothing beside Quit, so a stray Esc never quits the bridge.
async function askLeaving(picking: Picking, title: string, labels: string[], start: number): Promise<number | "leave" | "interrupted"> {
	const leaveRow = labels.length;
	const row = await picking.io.ask(title, [...labels, LEAVE_LABELS[picking.leave]], start, picking.leave === "back" ? leaveRow : undefined);

	if (row === undefined) {
		return "interrupted";
	}

	return row === leaveRow ? "leave" : row;
}

type AfterFailure = "key" | "provider" | "mode" | "use";

// After a failed model list, the user decides. The first row is never the
// model the pick started from, so Enter never spends money on a model the
// user didn't pick. Enter another key comes first when the list played on the
// API key, since the list is the request that tests the key. Use appears only
// when that model can play in its own run mode, which may not be the one that
// failed.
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

// Asks for the run mode until the user picks one that a provider has, or
// leaves. It starts on the mode given, as the other menus start on from. The
// leaving row is last, after the modes.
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

// The Run mode menu is the first, so its leaving row is its way back. A menu
// after it that goes back, or Pick another run mode, asks it again, on the
// mode last chosen.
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

// Asks whether to keep the sign-in each time the browser opens for it,
// starting on the saved answer, so the user can change it there. A plan that
// is signed in already asks only while no answer is saved. An answer saves
// before the sign-in, so a sign-in that fails still keeps it, and a sign-in
// that doesn't ask saves nothing. With none saved, the question starts on No,
// as the window's checkbox starts off.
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

// Asks for the provider in a run mode, then its model and effort, with the
// providers as they are each time, since a sign-in or a key may have changed
// them. A menu after the Provider menu that goes back asks it again, on the
// provider last chosen, and goes back to the Run mode menu when the Provider
// menu was skipped. After a failure, the user decides, and Enter another key
// asks for the key of the provider that failed, with no Provider menu.
async function pickProvider(picking: Picking, runMode: RunMode): Promise<PickResult | typeof BACK> {
	const { config, io } = picking;
	let from = picking.from.provider;
	let again: KeyFailed | undefined;

	for (;;) {
		const offered = offeredProviders(config, io.providers, runMode);
		const names = offered.map(({ name }) => name);
		// The menu shows even for one provider when it needs a sign-in or a
		// key, so neither the browser nor the key question comes before the
		// user asks.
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

// The choice the pick started from, kept after a failure.
function keptFrom({ from: { mode, provider, id, effort } }: Picking): PickResult {
	return { result: "kept", choice: { mode, provider, id, effort } };
}

// Signs in to the provider when its mode has a sign-in, then asks for the
// sign-in, the API key when it is missing, the model, and the effort. A
// question after the Sign-in menu that goes back asks it again. Going back
// from the first menu here passes the keep question, since the sign-in after
// it has already run. again asks for the key of a sign-in that failed on it,
// with no Sign-in menu.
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

// Asks for the provider's API key until the control layer holds it, masked
// as it is typed. Esc goes back, and a refusal asks again with its reason.
async function askKey(io: PickerIo, provider: Provider): Promise<true | typeof BACK | "interrupted"> {
	let warning: string | undefined;

	for (;;) {
		const answer = await io.askText(`Paste the API key for ${provider}`, { warning, masked: true });

		if (answer === undefined || answer === "back") {
			return answer === "back" ? BACK : "interrupted";
		}

		const held = io.setApiKey(provider, answer.text);

		if (held.ok) {
			return true;
		}

		warning = held.errors.join(". ");
	}
}

// A mode that can play on a plan's own login or on the provider's API key asks
// which, when both can be used: the plan when it is logged in, and the key
// even when it is missing, since picking it asks for it. A mode without a
// plan login has no sign-in, and plays on the key in API key mode, where
// ready is the key's. asked says whether the Sign-in menu showed, so Esc can
// come back to it.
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

	// Only one can be used here, so the reason is the other one's.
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

// Asks for the model and the effort from a provider's list. Esc in the Effort
// menu asks for the model again, on the model last chosen. Applying the choice
// warns about a model with no price, so the picker doesn't.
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
