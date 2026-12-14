// The setup form's rules apart from how it is drawn: the choice so far, which
// fields act and why the others don't, and the choice that Save posts.
// docs/design/core/bridge-window/page/setup-form.md has the design.

import type { Action } from "../../../bridge/src/control/actions.js";
import type { RunStatus, SavedSetup } from "../../../bridge/src/control/runs.js";
import type { Effort, Provider } from "../../../bridge/src/config.js";
import type { RunMode } from "../../../bridge/src/model/run-modes.js";
import type { EffortOption, ModelOption, ModelOptions, ProviderOption, RunModeOption, SetupChoice } from "../../../bridge/src/model/setup.js";

// The choice so far. A blank field isn't picked yet.
export interface Draft {
	mode: RunMode;
	provider: Provider | "";
	id: string;
	effort: Effort | "";
}

// The model list read for the draft's mode and provider: loading while the
// read waits, and undefined while none is asked.
export type ModelsRead = { state: "loading" } | ({ state: "read" } & ModelOptions);

// What the form has read: the run modes and the models of the draft.
export interface FormState {
	modes: RunModeOption[];
	draft: Draft;
	models: ModelsRead | undefined;
}

// A select's field: whether it acts, or the reason it doesn't, its options,
// and the notes under it.
export type SelectField<T> = Action & { options: T[]; notes: string[] };

export interface FormFields {
	providers: ProviderOption[];
	providerNote: string;
	keyError: string;
	model: SelectField<ModelOption>;
	effort: SelectField<EffortOption>;
	save: Action;
}

const BLANK: Omit<Draft, "mode"> = { provider: "", id: "", effort: "" };

const PICK_PROVIDER = "Pick a provider first";
const PICK_MODEL = "Pick a model first";
const LOADING = "Reading the provider's models";
const SET_KEY = "Set a valid API key first";
const SIGN_IN = "Sign in first";

type Applied = Pick<RunStatus, "model" | "mode">;

// --end-turn-only's setup has no model to start on.
function appliedDraft({ model, mode }: Applied): Draft | undefined {
	if (model === undefined || mode === undefined || mode === "end-turn-only") {
		return undefined;
	}

	return { mode, provider: model.provider as Provider, id: model.id, effort: model.effort as Effort | "" };
}

// Whether the form starts on the applied setup, or needs the saved one.
export const hasApplied = (status: Applied): boolean => appliedDraft(status) !== undefined;

// The form starts on the applied setup, so Edit changes it. With none, it
// starts on the config file's saved setup, such as one the launch couldn't
// apply, so the form fixes it. With neither, it starts on a blank choice in
// API key mode.
export function startDraft(status: Applied, saved?: SavedSetup): Draft {
	const applied = appliedDraft(status);

	if (applied !== undefined) {
		return applied;
	}

	return saved === undefined || saved.provider === "" ? { mode: "api-key", ...BLANK } : { ...saved };
}

const providersOf = (modes: RunModeOption[], mode: RunMode): ProviderOption[] => modes.find((option) => option.mode === mode)?.providers ?? [];

const pickedProvider = ({ modes, draft }: Pick<FormState, "modes" | "draft">): ProviderOption | undefined => providersOf(modes, draft.mode).find(({ name }) => name === draft.provider);

// A provider the new mode doesn't hold is dropped. The model and the effort
// stay until the new list shows whether it holds them.
export function withMode(draft: Draft, modes: RunModeOption[], mode: RunMode): Draft {
	const kept = providersOf(modes, mode).some(({ name }) => name === draft.provider);

	return kept ? { ...draft, mode } : { mode, ...BLANK };
}

export const withProvider = (draft: Draft, provider: Provider | ""): Draft => ({ ...draft, ...BLANK, provider });

// An effort the new model doesn't offer is dropped.
export function withModel(draft: Draft, read: ModelsRead | undefined, id: string): Draft {
	const model = modelOf(read, id);
	const kept = model?.efforts.some(({ effort }) => effort === draft.effort) ?? false;

	return { ...draft, id, effort: kept ? draft.effort : "" };
}

export const withEffort = (draft: Draft, effort: Effort | ""): Draft => ({ ...draft, effort });

// A list that loaded drops a model it doesn't hold, and the effort with it.
export function withModels(draft: Draft, read: ModelsRead): Draft {
	if (read.state !== "read" || !read.ok || draft.id === "") {
		return draft;
	}

	return modelOf(read, draft.id) === undefined ? { ...draft, id: "", effort: "" } : withModel(draft, read, draft.id);
}

function modelOf(read: ModelsRead | undefined, id: string): ModelOption | undefined {
	return read?.state === "read" && read.ok ? read.models.find((option) => option.id === id) : undefined;
}

// The query of GET /models for the draft, or undefined while its provider
// isn't picked or isn't ready, since such a list would only refuse.
export function modelsQuery(state: Pick<FormState, "modes" | "draft">): string | undefined {
	const provider = pickedProvider(state);

	if (provider === undefined || !provider.ready.ok) {
		return undefined;
	}

	return new URLSearchParams({ mode: state.draft.mode, provider: provider.name }).toString();
}

// The model list is what tests a key, so in a mode that plays on the key, a
// list that failed is the key's failure.
const keyFailed = ({ models }: FormState): string | undefined => models?.state === "read" && !models.ok ? models.error : undefined;

// Why the model field is off, or undefined while it acts. While the key field
// shows, a missing key or one the list refused gives one reason, since the
// key field says what went wrong.
function modelReason(state: FormState): string | undefined {
	const provider = pickedProvider(state);

	if (provider === undefined) {
		return PICK_PROVIDER;
	}

	if (showsKey(state.draft) && (!provider.ready.ok || keyFailed(state) !== undefined)) {
		return SET_KEY;
	}

	if (provider.signIn !== undefined && !provider.ready.ok) {
		return SIGN_IN;
	}

	if (!provider.ready.ok) {
		return provider.ready.reason;
	}

	if (state.models === undefined || state.models.state === "loading") {
		return LOADING;
	}

	return state.models.ok ? undefined : state.models.error;
}

const field = <T>(reason: string | undefined, options: T[], notes: string[] = []): SelectField<T> => reason === undefined ? { acts: true, options, notes } : { acts: false, reason, options: [], notes };

// Save acts once each field is picked and the setup action acts. Its reason
// names the first field left to pick.
function saveAction({ draft }: FormState, model: SelectField<ModelOption>, setup: Action): Action {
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

// The model field is off with the provider's reason until it is ready and its
// list has loaded, and the effort field follows the model's. While the key
// field or the sign-in shows, it stands for the provider's reason, and the
// key field holds the list's error.
export function formFields(state: FormState, setup: Action): FormFields {
	const provider = pickedProvider(state);
	const reason = modelReason(state);
	const read = state.models?.state === "read" ? state.models : undefined;
	const chosen = modelOf(state.models, state.draft.id);
	const model = field(reason, read?.ok === true ? read.models : [], [...read?.warnings ?? [], ...chosen?.warning === undefined ? [] : [chosen.warning]]);
	const effort = field(reason ?? (chosen === undefined ? PICK_MODEL : undefined), chosen?.efforts ?? []);

	return {
		providers: providersOf(state.modes, state.draft.mode),
		providerNote: provider === undefined || provider.ready.ok || showsKey(state.draft) || provider.signIn !== undefined ? "" : provider.ready.reason,
		keyError: showsKey(state.draft) ? keyFailed(state) ?? "" : "",
		model,
		effort,
		save: saveAction(state, model, setup),
	};
}

// The key field shows once a provider is picked in a mode that plays on its
// API key, so the user can check the key the provider has, or give one.
export const showsKey = ({ mode, provider }: Draft): boolean => mode === "api-key" && provider !== "";

// The sign-in for a picked provider that signs in through the browser: its
// button's label, and whether its plan is signed in already.
export interface SignInView {
	provider: Provider;
	label: string;
	signedIn: boolean;
}

export function signInOf(state: Pick<FormState, "modes" | "draft">): SignInView | undefined {
	const provider = pickedProvider(state);

	return provider?.signIn === undefined ? undefined : { provider: provider.name, label: provider.signIn, signedIn: provider.ready.ok };
}

export const choiceOf = ({ mode, provider, id, effort }: Draft): SetupChoice => ({ mode, provider, id, effort });
