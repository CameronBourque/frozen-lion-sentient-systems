// The setup choices that the console's picker and the window's form both
// offer: the run modes, the providers in each, the sign-ins, and the models.
// docs/design/core/picker/setup-module.md has the design.

import { type Config, type Effort, type ModelSetting, NO_PRICE, type Price, type Provider } from "../config.js";
import { UNSET } from "../unset.js";
import type { ModelInfo } from "./list-models.js";
import { type Facts, type FactsResult, callsTools, effortsFor, priceFor, priceLabel } from "./model-facts.js";
import { type ProviderDef, type Ready, type SignInChoice } from "./providers/provider.js";
import { RUN_MODES, type RunMode, runModeLabel } from "./run-modes.js";
import { hasPrice } from "./usage.js";

export interface ProviderOption {
	name: Provider;
	ready: Ready;
	// The provider's row when it signs in through the browser, which picking
	// it opens.
	signIn?: string;
}

// A run mode with no providers isn't available yet.
export interface RunModeOption {
	mode: RunMode;
	label: string;
	providers: ProviderOption[];
}

export interface SignInOption {
	choice: SignInChoice;
	label: string;
	ready: Ready;
}

// Reads no model list and checks no plan login, so it answers at once.
export function setupOptions(config: Config, providers: ProviderDef[]): RunModeOption[] {
	return RUN_MODES.map(({ mode, label }) => ({
		mode,
		label,
		providers: providers.flatMap(({ name, modes }) => {
			const support = modes[mode];

			return support === undefined ? [] : [{ name, ready: support.ready(config), signIn: support.signIn?.label }];
		}),
	}));
}

// The logins a mode with a plan login can play on: the plan's, and the
// provider's API key, which is ready when its API key mode is. A mode without
// a plan login has none. Checking the plan can open an Agent SDK session, so
// only the chosen provider's is checked.
export async function signInOptions(config: Config, providers: ProviderDef[], mode: RunMode, provider: Provider): Promise<SignInOption[]> {
	const modes = providers.find(({ name }) => name === provider)?.modes;
	const login = modes?.[mode]?.planLogin;

	if (modes === undefined || login === undefined) {
		return [];
	}

	const key = modes["api-key"]?.ready(config) ?? { ok: false, reason: `${provider} has no API key mode` };

	return [
		{ choice: "plan", label: login.label, ready: await login.check() },
		{ choice: "api-key", label: "API key", ready: key },
	];
}

export interface EffortOption {
	effort: Effort;
	label: string;
}

// price is the one a pick saves: none outside API key mode. warning says why
// the log would show no cost.
export interface ModelOption {
	id: string;
	label: string;
	price: Price;
	efforts: EffortOption[];
	warning?: string;
}

// warnings hold what still lets the list show, such as OpenRouter's list
// failing.
export type ModelOptions =
	| { ok: true; models: ModelOption[]; warnings: string[] }
	| { ok: false; error: string; warnings: string[] };

// Only the API key mode pays per token. A plan has no price per token, and an
// API price would make cost limits stop runs that cost the user nothing more.
function isPricedMode(mode: RunMode): boolean {
	return mode === "api-key";
}

// The provider's own list needs its key or its plan's token, so a provider
// that isn't ready lists nothing.
export async function modelOptions(config: Config, providers: ProviderDef[], mode: RunMode, provider: Provider, facts: () => Promise<FactsResult>): Promise<ModelOptions> {
	const support = providers.find(({ name }) => name === provider)?.modes[mode];

	if (support === undefined) {
		return { ok: false, error: `${provider} has no ${runModeLabel(mode)} mode`, warnings: [] };
	}

	const ready = support.ready(config);

	if (!ready.ok) {
		return { ok: false, error: ready.reason, warnings: [] };
	}

	const [listed, fetched] = await Promise.all([support.listModels(config), facts()]);
	const warnings = fetched.ok ? [] : [`${fetched.error}, so the list holds every model ${provider} has, with no prices`];

	if (!listed.ok) {
		return { ok: false, error: listed.error, warnings };
	}

	const models = usableModels(listed.models, provider, fetched);

	if (models.length === 0) {
		return { ok: false, error: `${provider} listed no models that call tools`, warnings };
	}

	return { ok: true, models: models.map((model) => modelOption(config.model, mode, provider, model, fetched)), warnings };
}

// The models that call tools. Without OpenRouter's facts there is nothing to
// go on, so every model stays.
function usableModels(models: ModelInfo[], provider: Provider, fetched: FactsResult): ModelInfo[] {
	// A list that gives the efforts lists only the models its mode can play.
	return fetched.ok ? models.filter(({ id, efforts }) => efforts !== undefined || callsTools(fetched.facts, provider, id)) : models;
}

function modelOption(saved: ModelSetting, mode: RunMode, provider: Provider, model: ModelInfo, fetched: FactsResult): ModelOption {
	const facts = fetched.ok ? fetched.facts : {};
	const priced = isPricedMode(mode);
	const { efforts, defaultEffort } = model.efforts === undefined ? effortsFor(facts, provider, model.id) : { efforts: model.efforts, defaultEffort: undefined };
	const price = priced ? chosenPrice(saved, provider, model.id, facts) : NO_PRICE;
	const option: ModelOption = {
		id: model.id,
		label: modelLabel(model, provider, facts, priced),
		price,
		efforts: efforts.map((effort) => ({ effort, label: effortLabel(effort, defaultEffort) })),
	};

	return priced && fetched.ok && !hasPrice(price) ? { ...option, warning: `OpenRouter lists no price for ${model.id}, so the log shows no cost. Set model.price in the config file to see it` } : option;
}

function modelLabel({ id, name }: ModelInfo, provider: Provider, facts: Facts, priced: boolean): string {
	const named = name === id ? id : `${name} (${id})`;

	return priced ? `${named}, ${priceLabel(priceFor(facts, provider, id))}` : named;
}

// Names the level that provider-default means, when OpenRouter says.
function effortLabel(effort: Effort, defaultEffort: string | undefined): string {
	return effort === "provider-default" && defaultEffort !== undefined ? `${effort} (${defaultEffort})` : effort;
}

// Each price the user saved for the same model wins, since they may have
// entered it themselves. An unset one takes OpenRouter's, so a price saved
// before the cache prices existed gains them.
function chosenPrice(saved: ModelSetting, provider: Provider, id: string, facts: Facts): Price {
	const listed = priceFor(facts, provider, id) ?? NO_PRICE;

	if (provider !== saved.provider || id !== saved.id) {
		return listed;
	}

	const fields = Object.keys(listed) as (keyof Price)[];

	return Object.fromEntries(fields.map((field) => [field, saved.price[field] === UNSET ? listed[field] : saved.price[field]])) as Price;
}

// What a front end sets up: a model setting without its price, which the
// model's option gives, and the sign-in for a mode with a plan login.
export type SetupChoice = Omit<ModelSetting, "price"> & { signIn?: SignInChoice };

// The reason for each field that can't play. An empty one can play.
export type SetupProblems = Partial<Record<"provider" | "signIn" | "id" | "effort", string>>;

// What the front end already fetched. Without the sign-ins or the models,
// checkSetup skips their checks, so it never fetches.
export interface Fetched {
	signIns?: SignInOption[];
	models?: ModelOption[];
}

export function checkSetup(config: Config, providers: ProviderDef[], choice: SetupChoice, { signIns, models }: Fetched = {}): SetupProblems {
	return { ...providerProblem(config, providers, choice), ...signInProblem(choice, signIns), ...modelProblems(choice, models) };
}

function providerProblem(config: Config, providers: ProviderDef[], { mode, provider }: SetupChoice): SetupProblems {
	if (provider === "") {
		return { provider: "No provider is picked" };
	}

	const ready = providers.find(({ name }) => name === provider)?.modes[mode]?.ready(config) ?? { ok: false, reason: `${provider} has no ${runModeLabel(mode)} mode` };

	return ready.ok ? {} : { provider: ready.reason };
}

function signInProblem({ signIn }: SetupChoice, signIns: SignInOption[] = []): SetupProblems {
	if (signIns.length === 0) {
		return {};
	}

	const picked = signIns.find(({ choice }) => choice === signIn);

	if (picked === undefined) {
		return { signIn: `Pick ${signIns.map(({ label }) => label).join(" or ")}` };
	}

	return picked.ready.ok ? {} : { signIn: picked.ready.reason };
}

function modelProblems({ provider, id, effort }: SetupChoice, models: ModelOption[] | undefined): SetupProblems {
	if (id === "") {
		return { id: "No model is picked" };
	}

	if (models === undefined) {
		return {};
	}

	const model = models.find((option) => option.id === id);

	if (model === undefined) {
		return { id: `${provider} lists no model ${id} that calls tools` };
	}

	if (effort === "") {
		return { effort: "No effort is picked" };
	}

	return model.efforts.some((option) => option.effort === effort) ? {} : { effort: `${id} has no ${effort} effort` };
}

// What a model list is read for: the run mode, a picked provider, and the
// sign-in for a mode with a plan login.
export type ListedFor = Pick<SetupChoice, "mode" | "signIn"> & { provider: Provider };

// Reads the provider's models for a choice, and tells the plan login the
// sign-in first, the plan when the choice names none, since the list and the
// runner depend on it. The control layer's modelLists is the one in use.
export type ModelList = (listed: ListedFor) => Promise<ModelOptions>;

// problems names the field each error is about, when there is one. warnings
// hold what still lets the model play, such as a model with no price.
export type ResolvedChoice =
	| { ok: true; model: ModelSetting; warnings: string[] }
	| { ok: false; errors: string[]; problems: SetupProblems; warnings: string[] };

function refused(problems: SetupProblems): ResolvedChoice {
	return { ok: false, errors: Object.values(problems), problems, warnings: [] };
}

// Checks a choice against the provider's own list and takes its price from
// there, so a price that a front end sent never plays. A provider that isn't
// ready reads no list. The list's own warnings are the reader's to give, so
// only the model's warning comes back.
export async function resolveChoice(config: Config, providers: ProviderDef[], list: ModelList, choice: SetupChoice): Promise<ResolvedChoice> {
	const { mode, provider, id, effort, signIn } = choice;
	const first = checkSetup(config, providers, choice);

	// checkSetup names no provider as a problem too.
	if (provider === "" || Object.keys(first).length > 0) {
		return refused(first);
	}

	const listed = await list({ mode, provider, signIn });

	if (!listed.ok) {
		return refused({ id: listed.error });
	}

	const problems = checkSetup(config, providers, choice, { models: listed.models });
	const option = listed.models.find((model) => model.id === id);

	if (Object.keys(problems).length > 0 || option === undefined) {
		return refused(problems);
	}

	return { ok: true, model: { mode, provider, id, effort, price: option.price }, warnings: option.warning === undefined ? [] : [option.warning] };
}
