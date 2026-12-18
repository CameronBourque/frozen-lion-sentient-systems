// Setup view: docs/design/core/bridge-window/control/views.md

import type { ReadInput } from "../reads/list.js";
import type { Action } from "../actions.js";
import type { SessionStatus } from "../session-store.js";
import type { SavedSetup } from "../setup.js";
import type { Effort, Provider } from "../../config.js";
import type { RunMode } from "../../model/run-modes.js";
import type { EffortOption, ModelOption, ModelOptions, ProviderOption, RunModeOption, SetupChoice } from "../../model/setup.js";

// A blank field isn't picked yet.
export interface Draft {
	mode: RunMode;
	provider: Provider | "";
	id: string;
	effort: Effort | "";
}

export type ModelsRead = { state: "loading" } | ({ state: "read" } & ModelOptions);

export interface SetupState {
	modes: RunModeOption[];
	draft: Draft;
	models: ModelsRead | undefined;
}

// The order each front end shows or asks the fields in.
export const SETUP_FIELD_NAMES = ["mode", "provider", "key", "signIn", "model", "effort"] as const;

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
	key: { shows: false } | { shows: true; provider: Provider; error: string };
	signIn: { shows: false } | ({ shows: true } & SignInView);
	model: ChoiceField<ModelOption>;
	effort: ChoiceField<EffortOption>;
}

export interface SetupView {
	fields: SetupFields;
	save: Action;
}

const BLANK: Omit<Draft, "mode"> = { provider: "", id: "", effort: "" };

const READING_MODES = "Reading the run modes";
const NO_PROVIDERS = "No provider plays in this mode yet";
const PICK_PROVIDER = "Pick a provider first";
const PICK_MODEL = "Pick a model first";
const LOADING = "Reading the provider's models";
const SET_KEY = "Set a valid API key first";
const SIGN_IN = "Sign in first";

type Applied = Pick<SessionStatus, "model" | "mode">;

// The end-turn-only setup has no model to start on.
function appliedDraft({ model, mode }: Applied): Draft | undefined {
	if (model === undefined || mode === undefined || mode === "end-turn-only") {
		return undefined;
	}

	return { mode, provider: model.provider as Provider, id: model.id, effort: model.effort as Effort | "" };
}

export const hasApplied = (status: Applied): boolean => appliedDraft(status) !== undefined;

export function startDraft(status: Applied, saved?: SavedSetup): Draft {
	const applied = appliedDraft(status);

	if (applied !== undefined) {
		return applied;
	}

	return saved === undefined || saved.provider === "" ? { mode: "api-key", ...BLANK } : { ...saved };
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

// The model and effort stay until the new list shows.
export function withMode(draft: Draft, modes: RunModeOption[], mode: RunMode): Draft {
	const kept = shownProviders(modes, mode).some(({ name }) => name === draft.provider);

	return kept ? { ...draft, mode } : { mode, ...BLANK };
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

// undefined until the provider is picked and ready.
export function modelsInput(state: Pick<SetupState, "modes" | "draft">): ReadInput<"models"> | undefined {
	const provider = pickedProvider(state);

	if (provider === undefined || !provider.ready.ok) {
		return undefined;
	}

	return { mode: state.draft.mode, provider: provider.name };
}

const showsKey = ({ mode, provider }: Draft): boolean => mode === "api-key" && provider !== "";

// The model list tests the key, so its failure is the key's.
const keyFailed = ({ models }: SetupState): string | undefined => models?.state === "read" && !models.ok ? models.error : undefined;

function modelReason(state: SetupState): string | undefined {
	const provider = pickedProvider(state);

	if (provider === undefined) {
		return PICK_PROVIDER;
	}

	if (showsKey(state.draft) && (!provider.ready.ok || keyFailed(state) !== undefined)) {
		return SET_KEY;
	}

	// A provider that shows and isn't ready has a sign-in.
	if (!provider.ready.ok) {
		return SIGN_IN;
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
			key: showsKey(draft) ? { shows: true, provider: draft.provider as Provider, error: keyFailed(state) ?? "" } : { shows: false },
			signIn: signInField(provider),
			model,
			effort: field(reason ?? (chosen === undefined ? PICK_MODEL : undefined), chosen?.efforts ?? [], draft.effort),
		},
		save: saveAction(state, model, setup),
	};
}

export const choiceOf = ({ mode, provider, id, effort }: Draft): SetupChoice => ({ mode, provider, id, effort });
