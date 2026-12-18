// Setup view: docs/design/core/bridge-window/control/views.md

import type { ReadInput } from "../reads/list.js";
import type { Action } from "../actions.js";
import type { SessionStatus } from "../session-store.js";
import type { SavedSetup } from "../setup.js";
import type { Effort, Provider } from "../../config.js";
import type { RunMode } from "../../model/run-modes.js";
import type { SignInChoice } from "../../model/providers/provider.js";
import type { EffortOption, ModelOption, ModelOptions, ProviderOption, RunModeOption, SetupChoice, SignInOption } from "../../model/setup.js";

// A blank field isn't picked yet.
export interface Draft {
	mode: RunMode;
	provider: Provider | "";
	id: string;
	effort: Effort | "";
	// The plan login or the API key, in a mode with a plan login.
	signIn: SignInChoice | "";
}

export type ModelsRead = { state: "loading" } | ({ state: "read" } & ModelOptions);

export type LoginsRead =
	| { state: "loading" }
	| { state: "read"; ok: true; options: SignInOption[] }
	| { state: "read"; ok: false; error: string };

export interface SetupState {
	modes: RunModeOption[];
	draft: Draft;
	models: ModelsRead | undefined;
	logins: LoginsRead | undefined;
}

// The order each front end shows or asks the fields in.
export const SETUP_FIELD_NAMES = ["mode", "provider", "login", "key", "signIn", "model", "effort"] as const;

// A field that picks one option. Its value is blank until one is picked.
export type ChoiceField<T> = Action & { shows: true; options: T[]; value: string; notes: string[] };

// A mode with no providers is off.
export type ModeOption = RunModeOption & Action;

export interface SignInView {
	provider: Provider;
	label: string;
	signedIn: boolean;
}

export interface SetupFields {
	mode: ChoiceField<ModeOption>;
	provider: ChoiceField<ProviderOption>;
	login: { shows: false } | ChoiceField<SignInOption>;
	key: { shows: false } | { shows: true; provider: Provider; error: string };
	signIn: { shows: false } | ({ shows: true } & SignInView);
	model: ChoiceField<ModelOption>;
	effort: ChoiceField<EffortOption>;
}

export interface SetupView {
	fields: SetupFields;
	save: Action;
}

const BLANK: Omit<Draft, "mode"> = { provider: "", id: "", effort: "", signIn: "" };

const READING_MODES = "Reading the run modes";
const NO_PROVIDERS = "No provider plays in this mode yet";
const PICK_PROVIDER = "Pick a provider first";
const PICK_MODEL = "Pick a model first";
const LOADING = "Reading the provider's models";
const SET_KEY = "Set a valid API key first";
const SIGN_IN = "Sign in first";
const READING_LOGINS = "Reading the sign-ins";
const PICK_LOGIN = "Pick a sign-in first";

type Applied = Pick<SessionStatus, "model" | "mode">;

// The end-turn-only setup has no model to start on.
function appliedDraft({ model, mode }: Applied): Draft | undefined {
	if (model === undefined || mode === undefined || mode === "end-turn-only") {
		return undefined;
	}

	return { mode, provider: model.provider as Provider, id: model.id, effort: model.effort as Effort | "", signIn: "" };
}

export const hasApplied = (status: Applied): boolean => appliedDraft(status) !== undefined;

export function startDraft(status: Applied, saved?: SavedSetup): Draft {
	const applied = appliedDraft(status);

	if (applied !== undefined) {
		return applied;
	}

	return saved === undefined || saved.provider === "" ? { mode: "api-key", ...BLANK } : { ...saved, signIn: "" };
}

// A provider the setup can't make ready, with a key or a sign-in, doesn't show.
const shows = (mode: RunMode, { ready, signIn }: ProviderOption): boolean => ready.ok || mode === "api-key" || signIn !== undefined;

const providersOf = (modes: RunModeOption[], mode: RunMode): ProviderOption[] => modes.find((option) => option.mode === mode)?.providers ?? [];

const shownProviders = (modes: RunModeOption[], mode: RunMode): ProviderOption[] => providersOf(modes, mode).filter((provider) => shows(mode, provider));

// What keeps each provider that doesn't show from playing.
function hiddenReasons(mode: RunMode, providers: ProviderOption[]): string[] {
	return providers.flatMap((provider) => shows(mode, provider) || provider.ready.ok ? [] : [provider.ready.reason]);
}

const pickedProvider = ({ modes, draft }: Pick<SetupState, "modes" | "draft">): ProviderOption | undefined => shownProviders(modes, draft.mode).find(({ name }) => name === draft.provider);

// The model and effort stay until the new list shows; the sign-in doesn't.
export function withMode(draft: Draft, modes: RunModeOption[], mode: RunMode): Draft {
	const kept = shownProviders(modes, mode).some(({ name }) => name === draft.provider);

	return kept ? { ...draft, mode, signIn: "" } : { mode, ...BLANK };
}

export const withSignIn = (draft: Draft, signIn: SignInChoice | ""): Draft => ({ ...draft, signIn });

// API key is usable with no key, since picking it shows the key field.
function usableLogins(modes: RunModeOption[], provider: Provider, options: SignInOption[]): SignInOption[] {
	const keyMode = providersOf(modes, "api-key").some(({ name }) => name === provider);

	return options.filter(({ choice, ready }) => ready.ok || (choice === "api-key" && keyMode));
}

// Keeps a usable sign-in, or starts on the first: the plan when it can play.
export function withLogins(draft: Draft, modes: RunModeOption[], read: LoginsRead): Draft {
	if (read.state !== "read" || !read.ok || draft.provider === "") {
		return draft;
	}

	const usable = usableLogins(modes, draft.provider, read.options);

	return usable.some(({ choice }) => choice === draft.signIn) ? draft : { ...draft, signIn: usable[0]?.choice ?? "" };
}

export const withProvider = (draft: Draft, provider: Provider | ""): Draft => ({ ...draft, ...BLANK, provider });

export function withModel(draft: Draft, read: ModelsRead | undefined, id: string): Draft {
	const model = modelOf(read, id);
	const kept = model?.efforts.some(({ effort }) => effort === draft.effort) ?? false;

	return { ...draft, id, effort: kept ? draft.effort : "" };
}

export const withEffort = (draft: Draft, effort: Effort | ""): Draft => ({ ...draft, effort });

export function withModels(draft: Draft, read: ModelsRead): Draft {
	if (read.state !== "read" || !read.ok || draft.id === "") {
		return draft;
	}

	return modelOf(read, draft.id) === undefined ? { ...draft, id: "", effort: "" } : withModel(draft, read, draft.id);
}

function modelOf(read: ModelsRead | undefined, id: string): ModelOption | undefined {
	return read?.state === "read" && read.ok ? read.models.find((option) => option.id === id) : undefined;
}

// undefined until a provider with a plan login is picked.
export function loginsInput(state: Pick<SetupState, "modes" | "draft">): ReadInput<"sign-in-options"> | undefined {
	const provider = pickedProvider(state);

	return provider?.planLogin === undefined ? undefined : { mode: state.draft.mode, provider: provider.name };
}

const showsKey = ({ mode, provider, signIn }: Draft): boolean => provider !== "" && (mode === "api-key" || signIn === "api-key");

const notUsable = (options: SignInOption[], usable: SignInOption[]): string[] => options.flatMap((option) => usable.includes(option) || option.ready.ok ? [] : [option.ready.reason]);

// Why the sign-in can't be picked, or undefined once it can.
function loginReason({ modes, logins }: SetupState, provider: Provider): string | undefined {
	if (logins === undefined || logins.state === "loading") {
		return READING_LOGINS;
	}

	if (!logins.ok) {
		return logins.error;
	}

	const usable = usableLogins(modes, provider, logins.options);

	return usable.length > 0 ? undefined : `${provider} can't sign in. ${notUsable(logins.options, usable).join(". ")}`;
}

// The API key login's key is ready when its option is.
function keyReady(state: SetupState, provider: ProviderOption): boolean {
	if (state.draft.mode === "api-key") {
		return provider.ready.ok;
	}

	return state.logins?.state === "read" && state.logins.ok && state.logins.options.some(({ choice, ready }) => choice === "api-key" && ready.ok);
}

// What the model list waits for, apart from the list itself.
function listBlocker(state: SetupState): string | undefined {
	const provider = pickedProvider(state);

	if (provider === undefined) {
		return PICK_PROVIDER;
	}

	if (provider.planLogin !== undefined) {
		const reason = loginReason(state, provider.name);

		if (reason !== undefined || state.draft.signIn === "") {
			return reason ?? PICK_LOGIN;
		}
	}

	if (showsKey(state.draft) && !keyReady(state, provider)) {
		return SET_KEY;
	}

	// A provider that shows and isn't ready has a sign-in.
	return provider.ready.ok ? undefined : SIGN_IN;
}

// undefined until the list's provider, sign-in, and key are ready.
export function modelsInput(state: SetupState): ReadInput<"models"> | undefined {
	const { mode, provider, signIn } = state.draft;

	if (listBlocker(state) !== undefined) {
		return undefined;
	}

	return { mode, provider: provider as Provider, ...signIn === "" ? {} : { signIn } };
}

// The model list tests the key, so its failure is the key's.
const keyFailed = ({ models }: SetupState): string | undefined => models?.state === "read" && !models.ok ? models.error : undefined;

function modelReason(state: SetupState): string | undefined {
	const blocker = listBlocker(state);

	if (blocker !== undefined) {
		return blocker;
	}

	if (showsKey(state.draft) && keyFailed(state) !== undefined) {
		return SET_KEY;
	}

	if (state.models === undefined || state.models.state === "loading") {
		return LOADING;
	}

	return state.models.ok ? undefined : state.models.error;
}

const field = <T>(reason: string | undefined, options: T[], value: string, notes: string[] = []): ChoiceField<T> => reason === undefined ? { shows: true, acts: true, options, value, notes } : { shows: true, acts: false, reason, options: [], value, notes };

// Its reason names the first field left to pick.
function saveAction({ draft }: SetupState, model: ChoiceField<ModelOption>, setup: Action): Action {
	if (!setup.acts) {
		return setup;
	}

	if (draft.provider === "") {
		return { acts: false, reason: "Pick a provider" };
	}

	if (!model.acts) {
		return { acts: false, reason: model.reason };
	}

	if (draft.id === "") {
		return { acts: false, reason: "Pick a model" };
	}

	return draft.effort === "" ? { acts: false, reason: "Pick an effort" } : { acts: true };
}

// A mode is off when no provider shows, with what keeps each one from playing.
function modeOption(option: RunModeOption): ModeOption {
	if (option.providers.length === 0) {
		return { ...option, acts: false, reason: NO_PROVIDERS };
	}

	return shownProviders([option], option.mode).length > 0 ? { ...option, acts: true } : { ...option, acts: false, reason: hiddenReasons(option.mode, option.providers).join(". ") };
}

function loginField(state: SetupState, provider: ProviderOption | undefined): SetupFields["login"] {
	if (provider?.planLogin === undefined) {
		return { shows: false };
	}

	const { modes, logins, draft } = state;
	const options = logins?.state === "read" && logins.ok ? logins.options : [];
	const usable = usableLogins(modes, provider.name, options);

	return field(loginReason(state, provider.name), usable, draft.signIn, notUsable(options, usable));
}

function signInField(provider: ProviderOption | undefined): SetupFields["signIn"] {
	return provider?.signIn === undefined ? { shows: false } : { shows: true, provider: provider.name, label: provider.signIn, signedIn: provider.ready.ok };
}

export function setupFields(state: SetupState, setup: Action): SetupView {
	const { modes, draft } = state;
	const provider = pickedProvider(state);
	const reason = modelReason(state);
	const read = state.models?.state === "read" ? state.models : undefined;
	const chosen = modelOf(state.models, draft.id);
	const reading = modes.length === 0 ? READING_MODES : undefined;
	const model = field(reason, read?.ok === true ? read.models : [], draft.id, [...read?.warnings ?? [], ...chosen?.warning === undefined ? [] : [chosen.warning]]);

	return {
		fields: {
			mode: field(reading, modes.map(modeOption), draft.mode),
			provider: field(reading, shownProviders(modes, draft.mode), draft.provider, hiddenReasons(draft.mode, providersOf(modes, draft.mode))),
			login: loginField(state, provider),
			key: showsKey(draft) ? { shows: true, provider: draft.provider as Provider, error: keyFailed(state) ?? "" } : { shows: false },
			signIn: signInField(provider),
			model,
			effort: field(reason ?? (chosen === undefined ? PICK_MODEL : undefined), chosen?.efforts ?? [], draft.effort),
		},
		save: saveAction(state, model, setup),
	};
}

export const choiceOf = ({ mode, provider, id, effort, signIn }: Draft): SetupChoice => ({ mode, provider, id, effort, ...signIn === "" ? {} : { signIn } });
