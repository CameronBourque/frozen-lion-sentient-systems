// Setup form rules: docs/design/core/bridge-window/page/setup-form.md

import type { ReadInput } from "../../../bridge/src/control/reads/list.js";
import type { Action } from "../../../bridge/src/control/actions.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import type { SavedSetup } from "../../../bridge/src/control/setup.js";
import type { Effort, Provider } from "../../../bridge/src/config.js";
import type { RunMode } from "../../../bridge/src/model/run-modes.js";
import type { EffortOption, ModelOption, ModelOptions, ProviderOption, RunModeOption, SetupChoice } from "../../../bridge/src/model/setup.js";

// A blank field isn't picked yet.
export interface Draft {
	mode: RunMode;
	provider: Provider | "";
	id: string;
	effort: Effort | "";
}

export type ModelsRead = { state: "loading" } | ({ state: "read" } & ModelOptions);

export interface FormState {
	modes: RunModeOption[];
	draft: Draft;
	models: ModelsRead | undefined;
}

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

const providersOf = (modes: RunModeOption[], mode: RunMode): ProviderOption[] => modes.find((option) => option.mode === mode)?.providers ?? [];

const pickedProvider = ({ modes, draft }: Pick<FormState, "modes" | "draft">): ProviderOption | undefined => providersOf(modes, draft.mode).find(({ name }) => name === draft.provider);

// The model and effort stay until the new list shows.
export function withMode(draft: Draft, modes: RunModeOption[], mode: RunMode): Draft {
	const kept = providersOf(modes, mode).some(({ name }) => name === draft.provider);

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
export function modelsInput(state: Pick<FormState, "modes" | "draft">): ReadInput<"models"> | undefined {
	const provider = pickedProvider(state);

	if (provider === undefined || !provider.ready.ok) {
		return undefined;
	}

	return { mode: state.draft.mode, provider: provider.name };
}

// The model list tests the key, so its failure is the key's.
const keyFailed = ({ models }: FormState): string | undefined => models?.state === "read" && !models.ok ? models.error : undefined;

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

// Its reason names the first field left to pick.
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

export const showsKey = ({ mode, provider }: Draft): boolean => mode === "api-key" && provider !== "";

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
