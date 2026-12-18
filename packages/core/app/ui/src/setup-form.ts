// Setup form: docs/design/core/bridge-window/page/setup-form.md

import type { Action } from "../../../bridge/src/control/actions.js";
import type { ReadInput } from "../../../bridge/src/control/reads/list.js";
import type { SessionStatus } from "../../../bridge/src/control/session-store.js";
import type { Effort, Provider } from "../../../bridge/src/config.js";
import type { SignInChoice } from "../../../bridge/src/model/providers/provider.js";
import type { RunMode } from "../../../bridge/src/model/run-modes.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, call, read } from "./bridge.js";
import { keyField } from "./key-field.js";
import { signInField } from "./sign-in-field.js";
import type { Draft, LoginsRead, ModeOption, ModelsRead, SetupView } from "../../../bridge/src/control/views/setup.js";
import { SETUP_FIELD_NAMES, choiceOf, hasApplied, loginsInput, modelsInput, setupFields, startDraft, withEffort, withLogins, withMode, withModel, withModels, withProvider, withSignIn } from "../../../bridge/src/control/views/setup.js";
import type { RunModeOption } from "../../../bridge/src/model/setup.js";

export interface SetupForm {
	open(): void;
	setStatus(status: SessionStatus): void;
}

type FieldName = "provider" | "login" | "model" | "effort";

const PROBLEM_FIELDS: Record<string, FieldName> = { provider: "provider", signIn: "login", id: "model", effort: "effort" };

const NONE_APPLIED = { model: undefined, mode: undefined };

function textElement(document: Document, tag: string, className: string, text = ""): HTMLElement {
	const element = document.createElement(tag);

	element.className = className;
	element.textContent = text;

	return element;
}

function selectField(document: Document, name: FieldName, label: string) {
	const wrap = document.createElement("label");
	const select = document.createElement("select");
	const note = textElement(document, "span", "field-note");
	const error = textElement(document, "span", "field-error");

	select.name = name;
	wrap.className = "field";
	wrap.append(textElement(document, "span", "question", label), select, note, error);

	return { wrap, select, note, error };
}

// A select with no option chosen shows nothing, so show the blank one.
function fillSelect(select: HTMLSelectElement, pick: string, options: [string, string][], value: string, action: Action): void {
	const document = select.ownerDocument;
	const blank = document.createElement("option");

	blank.value = "";
	blank.textContent = action.acts ? pick : action.reason;
	select.replaceChildren(blank, ...options.map(([optionValue, label]) => {
		const option = document.createElement("option");

		option.value = optionValue;
		option.textContent = label;

		return option;
	}));
	select.value = options.some(([optionValue]) => optionValue === value) ? value : "";
	select.disabled = !action.acts;
	select.title = action.acts ? "" : action.reason;
}

function modeRadios(document: Document, modes: ModeOption[], choose: (mode: RunMode) => void): HTMLLabelElement[] {
	return modes.map((option) => {
		const { mode, label } = option;
		const wrap = document.createElement("label");
		const radio = document.createElement("input");

		radio.type = "radio";
		radio.name = "mode";
		radio.value = mode;
		radio.disabled = !option.acts;
		wrap.title = option.acts ? "" : option.reason;
		radio.addEventListener("change", () => choose(mode));
		wrap.append(radio, label);

		return wrap;
	});
}

interface LatestRead<Input> {
	load(input: Input | undefined): Promise<void>;
	forget(): void;
}

// Reads once for each new input, and drops a reply that a newer input passed.
function latestRead<Input, Result>(fetch: (input: Input) => Promise<Result>, start: (loading: boolean) => void, answer: (result: Result) => void): LatestRead<Input> {
	let asked: string | undefined;

	return {
		load: async (input) => {
			const query = input === undefined ? undefined : JSON.stringify(input);

			if (query === asked) {
				return;
			}

			asked = query;
			start(input !== undefined);

			if (input === undefined) {
				return;
			}

			const result = await fetch(input);

			if (asked === query) {
				answer(result);
			}
		},
		forget: () => {
			asked = undefined;
		},
	};
}

// A reply after the draft or form moved on is dropped.
export function setupForm(root: HTMLElement, covered: HTMLElement, request: BridgeRequest): SetupForm {
	const document = root.ownerDocument;
	const form = document.createElement("form");
	const refusal = textElement(document, "p", "refusal");
	const modeSet = document.createElement("fieldset");
	const legend = textElement(document, "legend", "question", "Run mode");
	const radios = document.createElement("div");
	const fields = {
		provider: selectField(document, "provider", "Provider"),
		login: selectField(document, "login", "Sign-in"),
		model: selectField(document, "model", "Model"),
		effort: selectField(document, "effort", "Effort"),
	};
	// A new key or sign-in can make the provider ready, so read again.
	const key = keyField(document, request, () => readinessChanged());
	const signIn = signInField(document, request);
	const save = actionButton(document, "Save");
	const cancel = textElement(document, "button", "", "Cancel") as HTMLButtonElement;
	let status: SessionStatus | undefined;
	let modes: RunModeOption[] = [];
	let draft: Draft = startDraft(NONE_APPLIED);
	let models: ModelsRead | undefined;
	let logins: LoginsRead | undefined;
	let opener: Element | null = null;

	const setupAction = (): Action => status?.actions.setup ?? { acts: false, reason: "The bridge hasn't sent its status yet" };

	const clearErrors = (): void => {
		refusal.textContent = "";
		key.clearError();
		Object.values(fields).forEach(({ error }) => {
			error.textContent = "";
		});
	};

	const view = (): SetupView => setupFields({ modes, draft, models, logins }, setupAction());

	const draw = (): void => {
		const { fields: shown, save: saveAction } = view();

		radios.querySelectorAll("input").forEach((radio) => {
			radio.checked = radio.value === shown.mode.value;
		});
		fillSelect(fields.provider.select, "Pick a provider", shown.provider.options.map(({ name }) => [name, name]), shown.provider.value, shown.provider);
		fields.provider.note.textContent = shown.provider.notes.join(" ");
		fields.login.wrap.hidden = !shown.login.shows;

		if (shown.login.shows) {
			fillSelect(fields.login.select, "Pick a sign-in", shown.login.options.map(({ choice, label }) => [choice, label]), shown.login.value, shown.login);
			fields.login.note.textContent = shown.login.notes.join(" ");
		}

		key.show(shown.key.shows ? shown.key.provider : undefined);
		key.setListError(shown.key.shows ? shown.key.error : "");
		signIn.show(shown.signIn.shows ? shown.signIn : undefined);
		fillSelect(fields.model.select, "Pick a model", shown.model.options.map(({ id, label }) => [id, label]), shown.model.value, shown.model);
		fields.model.note.textContent = shown.model.notes.join(" ");
		fillSelect(fields.effort.select, "Pick an effort", shown.effort.options.map(({ effort, label }) => [effort, label]), shown.effort.value, shown.effort);
		save.setAction(saveAction);
	};

	const modelReads = latestRead((input: ReadInput<"models">) => read(request, "models", input), (loading) => {
		models = loading ? { state: "loading" } : undefined;
	}, (result) => {
		models = result.ok ? { state: "read", ...result.value } : { state: "read", ok: false, error: result.error, warnings: [] };
		draft = withModels(draft, models);
		draw();
	});

	const loadModels = (): Promise<void> => modelReads.load(modelsInput({ modes, draft, models, logins }));

	// The model list waits for a sign-in that the plan login's read picks.
	const loginReads = latestRead((input: ReadInput<"sign-in-options">) => read(request, "sign-in-options", input), (loading) => {
		logins = loading ? { state: "loading" } : undefined;
	}, (result) => {
		logins = result.ok ? { state: "read", ok: true, options: result.value } : { state: "read", ok: false, error: result.error };
		draft = withLogins(draft, modes, logins);
		void loadModels();
		draw();
	});

	const loadLogins = (): Promise<void> => loginReads.load(loginsInput({ modes, draft }));

	const forgetReads = (): void => {
		modelReads.forget();
		loginReads.forget();
	};

	const change = (next: Draft): void => {
		draft = next;
		clearErrors();
		void loadLogins();
		void loadModels();
		draw();
	};

	const close = (): void => {
		root.hidden = true;
		covered.inert = false;
		forgetReads();

		if (opener instanceof HTMLElement && opener.isConnected) {
			opener.focus();
		}
	};

	const readModes = async (): Promise<void> => {
		const applied = hasApplied(status ?? NONE_APPLIED);
		const [result, saved] = await Promise.all([read(request, "setup-options", {}), applied ? undefined : read(request, "saved-setup", {})]);

		if (root.hidden) {
			return;
		}

		if (!result.ok) {
			refusal.textContent = result.error;

			return;
		}

		if (saved?.ok === true) {
			draft = startDraft(NONE_APPLIED, saved.value);
		}

		modes = result.value;
		radios.replaceChildren(...modeRadios(document, view().fields.mode.options, (mode) => change(withMode(draft, modes, mode))));
		change(withMode(draft, modes, draft.mode));
		radios.querySelector<HTMLInputElement>("input:checked")?.focus();
	};

	const readinessChanged = async (): Promise<void> => {
		const result = await read(request, "setup-options", {});

		if (root.hidden) {
			return;
		}

		if (!result.ok) {
			refusal.textContent = result.error;

			return;
		}

		modes = result.value;
		forgetReads();
		void loadLogins();
		void loadModels();
		draw();
	};

	// A changed key goes first, so the saved setup plays on it.
	const send = async (): Promise<void> => {
		if (save.button.disabled) {
			return;
		}

		clearErrors();

		if (!await key.apply()) {
			return;
		}

		const { errors, problems } = await call(request, "setup", { ...choiceOf(draft), save: true });

		if (errors.length === 0) {
			close();

			return;
		}

		// A hidden field's error goes under the fields, where it shows.
		const shownField = (name: string): FieldName | undefined => {
			const field = PROBLEM_FIELDS[name] as FieldName | undefined;

			return field !== undefined && !fields[field].wrap.hidden ? field : undefined;
		};

		for (const [name, message] of Object.entries(problems)) {
			const field = shownField(name);

			if (field !== undefined) {
				fields[field].error.textContent = message;
			}
		}

		const fieldMessages = new Set(Object.entries(problems).filter(([name]) => shownField(name) !== undefined).map(([, message]) => message));

		refusal.textContent = errors.filter((message) => !fieldMessages.has(message)).join(" ");
	};

	fields.provider.select.addEventListener("change", () => change(withProvider(draft, fields.provider.select.value as Provider | "")));
	fields.login.select.addEventListener("change", () => change(withSignIn(draft, fields.login.select.value as SignInChoice | "")));
	fields.model.select.addEventListener("change", () => change(withModel(draft, models, fields.model.select.value)));
	fields.effort.select.addEventListener("change", () => change(withEffort(draft, fields.effort.select.value as Effort | "")));
	save.button.type = "submit";
	cancel.type = "button";
	cancel.addEventListener("click", close);
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void send();
	});
	form.addEventListener("keydown", (event) => {
		if (event.key === "Escape") {
			close();
		}
	});
	radios.className = "run-modes";
	modeSet.append(legend, radios);

	const buttons = document.createElement("div");

	buttons.className = "form-buttons";
	buttons.append(save.button, cancel);
	const wraps: Record<typeof SETUP_FIELD_NAMES[number], HTMLElement> = { mode: modeSet, provider: fields.provider.wrap, login: fields.login.wrap, key: key.wrap, signIn: signIn.wrap, model: fields.model.wrap, effort: fields.effort.wrap };

	form.append(textElement(document, "h2", "", "Set up the built-in agent"), ...SETUP_FIELD_NAMES.map((name) => wraps[name]), refusal, buttons);
	root.classList.add("setup-form");
	root.tabIndex = -1;
	root.hidden = true;
	root.replaceChildren(form);

	return {
		open: () => {
			opener = document.activeElement;
			modes = [];
			models = undefined;
			logins = undefined;
			forgetReads();
			draft = startDraft(status ?? NONE_APPLIED);
			radios.replaceChildren();
			key.reset();
			signIn.reset();
			clearErrors();
			draw();
			root.hidden = false;
			covered.inert = true;
			root.focus();
			void readModes();
		},
		setStatus: (next) => {
			const ended = status?.signIn.state === "waiting" && next.signIn.state !== "waiting";

			status = next;
			signIn.setStatus(next.signIn, next.actions["sign-in"]);

			if (!root.hidden && next.connection !== "agent") {
				close();

				return;
			}

			if (!root.hidden && ended) {
				void readinessChanged();
			}

			// Only Save follows the status, so a select stays as it was left.
			save.setAction(view().save);
		},
	};
}
