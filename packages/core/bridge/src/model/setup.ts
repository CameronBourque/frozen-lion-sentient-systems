// Setup module: docs/design/core/picker/setup-module.md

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
	signIn?: string;
	planLogin?: string;
}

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

// Reads no list and checks no login, so it answers at once.
export function setupOptions(config: Config, providers: ProviderDef[]): RunModeOption[] {
	return RUN_MODES.map(({ mode, label }) => ({
		mode,
		label,
		providers: providers.flatMap(({ name, modes }) => {
			const support = modes[mode];

			return support === undefined ? [] : [{ name, ready: support.ready(config), signIn: support.signIn?.label, planLogin: support.planLogin?.label }];
		}),
	}));
}

// Checking a plan can open an Agent SDK session, so check only this one.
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

export interface ModelOption {
	id: string;
	label: string;
	price: Price;
	efforts: EffortOption[];
	warning?: string;
}

export type ModelOptions =
	| { ok: true; models: ModelOption[]; warnings: string[] }
	| { ok: false; error: string; warnings: string[] };

// A plan's price would make cost limits stop runs that cost nothing more.
function isPricedMode(mode: RunMode): boolean {
	return mode === "api-key";
}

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

// Without OpenRouter's facts there is nothing to go on, so all stay.
function usableModels(models: ModelInfo[], provider: Provider, fetched: FactsResult): ModelInfo[] {
	// A list that gives efforts lists only models its mode can play.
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

function effortLabel(effort: Effort, defaultEffort: string | undefined): string {
	return effort === "provider-default" && defaultEffort !== undefined ? `${effort} (${defaultEffort})` : effort;
}

// The user's saved prices win; unset ones take OpenRouter's.
function chosenPrice(saved: ModelSetting, provider: Provider, id: string, facts: Facts): Price {
	const listed = priceFor(facts, provider, id) ?? NO_PRICE;

	if (provider !== saved.provider || id !== saved.id) {
		return listed;
	}

	const fields = Object.keys(listed) as (keyof Price)[];

	return Object.fromEntries(fields.map((field) => [field, saved.price[field] === UNSET ? listed[field] : saved.price[field]])) as Price;
}

export type SetupChoice = Omit<ModelSetting, "price"> & { signIn?: SignInChoice };

export type SetupProblems = Partial<Record<"provider" | "signIn" | "id" | "effort", string>>;

// Without these, checkSetup skips their checks, so it never fetches.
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

export type ListedFor = Pick<SetupChoice, "mode" | "signIn"> & { provider: Provider };

// The control layer's modelLists is the one in use.
export type ModelList = (listed: ListedFor) => Promise<ModelOptions>;

export type ResolvedChoice =
	| { ok: true; model: ModelSetting; warnings: string[] }
	| { ok: false; errors: string[]; problems: SetupProblems; warnings: string[] };

function refused(problems: SetupProblems): ResolvedChoice {
	return { ok: false, errors: Object.values(problems), problems, warnings: [] };
}

// The list's warnings are its reader's to give, so only the model's return.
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

// Why npm run ask can't play the saved model without a terminal.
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
