// Picker: docs/design/core/picker/menus.md

import type { Config, Provider } from "../../config.js";
import type { Ask, AskText } from "../../model/menu.js";
import type { ProviderDef } from "../../model/providers/provider.js";
import { type RunMode, runModeLabel } from "../../model/run-modes.js";
import { type ModelList, type SetupChoice, type SignInOption, checkSetup, setupOptions, signInOptions } from "../../model/setup.js";
import {
	type ChoiceField, type Draft, type LoginsRead, type ModeOption, type ModelsRead, SETUP_FIELD_NAMES, type SetupFields,
	choiceOf, setupFields, withLogins, withMode, withModel, withProvider, withSignIn,
} from "../views/setup.js";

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

type FieldName = typeof SETUP_FIELD_NAMES[number];

// Esc goes back to asked's last menu; an earlier pick clears later starts.
interface Walk extends PickOptions {
	config: Config;
	io: PickerIo;
	draft: Draft;
	logins: LoginsRead | undefined;
	models: ModelsRead | undefined;
	asked: FieldName[];
	starts: Partial<Record<FieldName, string>>;
}

// back: Esc; failed: the What now? menu, with Enter another key when onKey.
type Step =
	| { to: "next" }
	| { to: "back" }
	| { to: "failed"; onKey: boolean }
	| { to: "end"; result: PickResult };

const NEXT: Step = { to: "next" };
const BACK_STEP: Step = { to: "back" };
const INTERRUPTED: Step = { to: "end", result: { result: "interrupted" } };

const LEAVE_LABELS: Record<PickOptions["leave"], string> = { quit: "Quit", back: "Back" };

const KEEP_QUESTION = "Keep me signed in on this computer?";
const KEEP_LABELS = ["Yes, keep me signed in", "No, sign in on each start"];

const BACK = Symbol("back");

// Read the options each time: a sign-in or a key may have changed them.
function fieldsOf(walk: Walk): SetupFields {
	const { config, io, draft, models, logins } = walk;

	return setupFields({ modes: setupOptions(config, io.providers), draft, models, logins }, { acts: true }).fields;
}

const startOf = (walk: Walk, name: FieldName, from: string): string => walk.starts[name] ?? from;

function answered(walk: Walk, name: FieldName, value: string): Step {
	const later = SETUP_FIELD_NAMES.slice(SETUP_FIELD_NAMES.indexOf(name) + 1);

	walk.asked.push(name);
	walk.starts = { ...Object.fromEntries(Object.entries(walk.starts).filter(([field]) => !later.includes(field as FieldName))), [name]: value };

	return NEXT;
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
async function askLeaving(walk: Walk, title: string, labels: string[], start: number): Promise<number | "leave" | "interrupted"> {
	const leaveRow = labels.length;
	const row = await walk.io.ask(title, [...labels, LEAVE_LABELS[walk.leave]], start, walk.leave === "back" ? leaveRow : undefined);

	if (row === undefined) {
		return "interrupted";
	}

	return row === leaveRow ? "leave" : row;
}

const LEFT: Record<"leave" | "interrupted", Step> = { leave: { to: "end", result: { result: "cancelled" } }, interrupted: INTERRUPTED };

// An off mode with no providers isn't available yet; another says why.
async function askRunMode(walk: Walk, from: RunMode): Promise<ModeOption | "leave" | "interrupted"> {
	const options = fieldsOf(walk).mode.options;
	const labels = options.map(({ label, providers }) => providers.length > 0 ? label : `${label} (not available yet)`);
	const row = await askLeaving(walk, "Run mode", labels, Math.max(options.findIndex(({ mode }) => mode === from), 0));

	if (typeof row !== "number") {
		return row;
	}

	const chosen = options[row];

	if (chosen.acts) {
		return chosen;
	}

	walk.io.warn(chosen.providers.length === 0 ? `${chosen.label} isn't available yet, so pick another run mode` : `No provider can play in ${chosen.label}, so pick another run mode or ${LEAVE_LABELS[walk.leave]}. ${chosen.reason}`);

	return askRunMode(walk, chosen.mode);
}

async function askMode(walk: Walk): Promise<Step> {
	const chosen = await askRunMode(walk, startOf(walk, "mode", walk.from.mode) as RunMode);

	if (typeof chosen === "string") {
		return LEFT[chosen];
	}

	walk.draft = withMode(walk.draft, fieldsOf(walk).mode.options, chosen.mode);

	return answered(walk, "mode", chosen.mode);
}

// Shows for one provider too when it needs a sign-in or a key.
async function askProvider(walk: Walk): Promise<Step> {
	const { options } = fieldsOf(walk).provider;

	if (options.length === 1 && options[0].ready.ok) {
		walk.draft = withProvider(walk.draft, options[0].name);

		return NEXT;
	}

	// A provider that isn't ready is named by its sign-in, where it has one.
	const labels = options.map(({ name, ready, signIn }) => !ready.ok && signIn !== undefined ? signIn : name);
	const provider = await askFor(walk.io, "Provider", options.map(({ name }) => name), labels, startOf(walk, "provider", walk.from.provider));

	if (provider === undefined || provider === BACK) {
		return provider === BACK ? BACK_STEP : INTERRUPTED;
	}

	walk.draft = withProvider(walk.draft, provider);

	return answered(walk, "provider", provider);
}

// With one login usable, the menu is skipped, and the other's reason logged.
async function askLogin(walk: Walk): Promise<Step> {
	const { config, io, draft } = walk;

	if (!fieldsOf(walk).login.shows) {
		return NEXT;
	}

	walk.logins = { state: "read", ok: true, options: await signInOptions(config, io.providers, draft.mode, draft.provider as Provider) };
	walk.draft = withSignIn(draft, "");

	// The provider has a plan login, so the field still shows.
	const login = fieldsOf(walk).login as ChoiceField<SignInOption>;

	if (!login.acts) {
		io.warn(login.reason);

		return { to: "failed", onKey: false };
	}

	if (login.options.length === 1) {
		io.debug("sign_in_skipped", `Skipped the Sign-in menu: ${login.notes[0]}`);
		walk.draft = withLogins(walk.draft, setupOptions(config, io.providers), walk.logins);

		return NEXT;
	}

	const choice = await askFor(io, "Sign-in", login.options.map(({ choice: option }) => option), login.options.map(({ label }) => label), "plan");

	if (choice === undefined || choice === BACK) {
		return choice === BACK ? BACK_STEP : INTERRUPTED;
	}

	walk.draft = withSignIn(walk.draft, choice);

	return answered(walk, "login", choice);
}

async function askKey(walk: Walk): Promise<Step> {
	const { io, draft } = walk;
	let warning: string | undefined;

	for (;;) {
		const answer = await io.askText(`Paste the API key for ${draft.provider}`, { warning, masked: true });

		if (answer === undefined || answer === "back") {
			return answer === "back" ? BACK_STEP : INTERRUPTED;
		}

		const held = await io.setApiKey(draft.provider as Provider, answer.text);

		if (held.ok) {
			return NEXT;
		}

		warning = held.errors.join(". ");
	}
}

// A provider with no key asks for one; the question isn't a menu to go back to.
function askMissingKey(walk: Walk): Promise<Step> | Step {
	const { key } = fieldsOf(walk);

	return key.shows && !key.ready ? askKey(walk) : NEXT;
}

// Unsaved, it starts on No, as the window does. Esc later passes the sign-in.
async function askSignIn(walk: Walk): Promise<Step> {
	const { config, io } = walk;
	const signIn = fieldsOf(walk).signIn;

	if (!signIn.shows) {
		return NEXT;
	}

	const saved = config.keepPlanSignIn === true;
	const asks = !signIn.signedIn || config.keepPlanSignIn === "";
	const keep = asks ? await askFor(io, KEEP_QUESTION, [true, false], KEEP_LABELS, saved) : saved;

	if (keep === undefined || keep === BACK) {
		return keep === BACK ? BACK_STEP : INTERRUPTED;
	}

	if (asks) {
		io.setKeepSignIn(keep);
	}

	return (await io.signIn(signIn.provider)).ok ? NEXT : { to: "failed", onKey: false };
}

// Each field before it is answered; Esc from Effort keeps the list it read.
async function askModel(walk: Walk, returned: boolean): Promise<Step> {
	const { io } = walk;

	if (!returned) {
		const { mode, provider, signIn } = walk.draft;
		const listed = await io.listModels({ mode, provider: provider as Provider, ...signIn === "" ? {} : { signIn } });

		walk.models = { state: "read", ...listed };

		if (!listed.ok) {
			io.warn(listed.error);

			return { to: "failed", onKey: fieldsOf(walk).key.shows };
		}
	}

	const { options } = fieldsOf(walk).model;
	const id = await askFor(io, `${walk.draft.provider} model`, options.map((option) => option.id), options.map(({ label }) => label), startOf(walk, "model", walk.from.id));

	if (id === undefined || id === BACK) {
		return id === BACK ? BACK_STEP : INTERRUPTED;
	}

	walk.draft = withModel(walk.draft, walk.models, id);

	return answered(walk, "model", id);
}

// Applying warns about a model with no price, so the picker doesn't.
async function askEffort(walk: Walk): Promise<Step> {
	const { options } = fieldsOf(walk).effort;
	const effort = await askFor(walk.io, "Effort", options.map((option) => option.effort), options.map(({ label }) => label), walk.from.effort);

	if (effort === undefined || effort === BACK) {
		return effort === BACK ? BACK_STEP : INTERRUPTED;
	}

	return { to: "end", result: { result: "picked", choice: choiceOf({ ...walk.draft, effort }) } };
}

const ASKERS: Record<FieldName, (walk: Walk, returned: boolean) => Promise<Step> | Step> = {
	mode: askMode,
	provider: askProvider,
	login: askLogin,
	key: askMissingKey,
	signIn: askSignIn,
	model: askModel,
	effort: askEffort,
};

type AfterFailure = "key" | "provider" | "mode" | "use";

// The first row is never from, so Enter never plays a model not picked.
async function askAfterFailure(walk: Walk, onKey: boolean): Promise<AfterFailure | "leave" | "interrupted"> {
	const { config, io, from: { mode, provider, id } } = walk;
	const fromCanPlay = Object.keys(checkSetup(config, io.providers, walk.from)).length === 0;
	const choices: AfterFailure[] = [...(onKey ? ["key" as const] : []), "provider", "mode", ...(fromCanPlay ? ["use" as const] : [])];
	const labels: Record<AfterFailure, string> = {
		key: "Enter another key",
		provider: fieldsOf(walk).provider.options.length > 1 ? "Pick another provider" : "Try again",
		mode: "Pick another run mode",
		use: `Use ${id} (${provider}, ${runModeLabel(mode)})`,
	};
	const row = await askLeaving(walk, "What now?", choices.map((choice) => labels[choice]), 0);

	return typeof row === "number" ? choices[row] : row;
}

const indexOf = (name: FieldName): number => SETUP_FIELD_NAMES.indexOf(name);

// The field to ask after a failure, or the pick's end.
async function recover(walk: Walk, onKey: boolean): Promise<number | PickResult> {
	const next = await askAfterFailure(walk, onKey);

	if (next === "use") {
		const { mode, provider, id, effort } = walk.from;

		return { result: "kept", choice: { mode, provider, id, effort } };
	}

	if (next === "leave" || next === "interrupted") {
		return next === "leave" ? { result: "cancelled" } : { result: "interrupted" };
	}

	if (next === "key") {
		const keyed = await askKey(walk);

		if (keyed.to === "end") {
			return keyed.result;
		}

		return keyed.to === "back" ? back(walk) : indexOf("model");
	}

	const field = next === "mode" ? "mode" : "provider";

	walk.asked = walk.asked.filter((name) => indexOf(name) < indexOf(field));

	return indexOf(field);
}

// The last menu that showed; the run mode always shows, so there is one.
function back(walk: Walk): number {
	return indexOf(walk.asked.pop() ?? "mode");
}

export async function pickModel(config: Config, io: PickerIo, { from = config.model, leave = "quit" }: Partial<PickOptions> = {}): Promise<PickResult> {
	const walk: Walk = { config, io, from, leave, draft: { mode: from.mode, provider: "", id: "", effort: "", signIn: "" }, logins: undefined, models: undefined, asked: [], starts: {} };
	let index = 0;
	let returned = false;

	for (;;) {
		const step = await ASKERS[SETUP_FIELD_NAMES[index]](walk, returned);

		returned = false;

		if (step.to === "end") {
			return step.result;
		}

		if (step.to === "next") {
			index += 1;
			continue;
		}

		const target = step.to === "back" ? back(walk) : await recover(walk, step.onKey);

		if (typeof target !== "number") {
			return target;
		}

		returned = step.to === "back";
		index = target;
	}
}
