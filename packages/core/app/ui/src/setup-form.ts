// The setup form, which covers the feed while it is open: the run mode, the
// provider, its key or sign-in, the model, and the effort, with Save.
// docs/design/core/bridge-window/page/setup-form.md has the design.

import type { Action } from "../../../bridge/src/control/actions.js";
import type { RunStatus, SavedSetup } from "../../../bridge/src/control/runs.js";
import type { Effort, Provider } from "../../../bridge/src/config.js";
import type { RunMode } from "../../../bridge/src/model/run-modes.js";
import type { ModelOptions, RunModeOption } from "../../../bridge/src/model/setup.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, postCall, read } from "./bridge.js";
import { keyField } from "./key-field.js";
import { signInField } from "./sign-in-field.js";
import { type Draft, type FormFields, type ModelsRead, choiceOf, formFields, hasApplied, modelsQuery, showsKey, signInOf, startDraft, withEffort, withMode, withModel, withModels, withProvider } from "./setup-fields.js";

export interface SetupForm {
	open(): void;
	setStatus(status: RunStatus): void;
}

type FieldName = "provider" | "model" | "effort";

// The field that each of POST /setup's problems is about.
const PROBLEM_FIELDS: Record<string, FieldName> = { provider: "provider", id: "model", effort: "effort" };

const READING_MODES = "Reading the run modes";
const NONE_APPLIED = { model: undefined, mode: undefined };
const NO_PROVIDERS = "No provider plays in this mode yet";

function textElement(document: Document, tag: string, className: string, text = ""): HTMLElement {
	const element = document.createElement(tag);

	element.className = className;
	element.textContent = text;

	return element;
}

// A labeled select with a note and an error under it.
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

// Sets a select's options after a blank one, which names what to pick, or
// why the field is off. A value with no option, such as a model kept while
// its provider isn't ready, shows the blank one, since a select with no
// option chosen shows nothing.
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

// A radio button for each run mode. A mode with no providers is off.
function modeRadios(document: Document, modes: RunModeOption[], choose: (mode: RunMode) => void): HTMLLabelElement[] {
	return modes.map(({ mode, label, providers }) => {
		const wrap = document.createElement("label");
		const radio = document.createElement("input");

		radio.type = "radio";
		radio.name = "mode";
		radio.value = mode;
		radio.disabled = providers.length === 0;
		wrap.title = radio.disabled ? NO_PROVIDERS : "";
		radio.addEventListener("change", () => choose(mode));
		wrap.append(radio, label);

		return wrap;
	});
}

// Draws the form once, hidden. open reads the run modes and starts on the
// applied setup, and each change reads the provider's models again once it
// is ready. A reply that comes after the draft or the form moved on is
// dropped. Save follows the setup action, and the form closes when the
// connection isn't the built-in agent, whose setup it is.
export function setupForm(root: HTMLElement, covered: HTMLElement, request: BridgeRequest): SetupForm {
	const document = root.ownerDocument;
	const form = document.createElement("form");
	const refusal = textElement(document, "p", "refusal");
	const modeSet = document.createElement("fieldset");
	const legend = textElement(document, "legend", "question", "Run mode");
	const radios = document.createElement("div");
	const fields = {
		provider: selectField(document, "provider", "Provider"),
		model: selectField(document, "model", "Model"),
		effort: selectField(document, "effort", "Effort"),
	};
	// A new key or a sign-in that ends can make the provider ready, so the form
	// reads the run modes and the models again.
	const key = keyField(document, request, () => readinessChanged());
	const signIn = signInField(document, request);
	const save = actionButton(document, "Save");
	const cancel = textElement(document, "button", "", "Cancel") as HTMLButtonElement;
	let status: RunStatus | undefined;
	let modes: RunModeOption[] = [];
	let draft: Draft = startDraft(NONE_APPLIED);
	let models: ModelsRead | undefined;
	// The models query asked last, or undefined while none is asked.
	let asked: string | undefined;
	let opener: Element | null = null;

	const setupAction = (): Action => status?.actions.setup ?? { acts: false, reason: "The bridge hasn't sent its status yet" };

	const clearErrors = (): void => {
		refusal.textContent = "";
		key.clearError();
		Object.values(fields).forEach(({ error }) => {
			error.textContent = "";
		});
	};

	const drawFields = (shown: FormFields): void => {
		const providers = modes.length === 0 ? { acts: false, reason: READING_MODES } as const : { acts: true } as const;

		fillSelect(fields.provider.select, "Pick a provider", shown.providers.map(({ name }) => [name, name]), draft.provider, providers);
		fields.provider.note.textContent = shown.providerNote;
		key.setListError(shown.keyError);
		fillSelect(fields.model.select, "Pick a model", shown.model.options.map(({ id, label }) => [id, label]), draft.id, shown.model);
		fields.model.note.textContent = shown.model.notes.join(" ");
		fillSelect(fields.effort.select, "Pick an effort", shown.effort.options.map(({ effort, label }) => [effort, label]), draft.effort, shown.effort);
		save.setAction(shown.save);
	};

	const draw = (): void => {
		radios.querySelectorAll("input").forEach((radio) => {
			radio.checked = radio.value === draft.mode;
		});
		key.show(showsKey(draft) ? draft.provider as Provider : undefined);
		signIn.show(signInOf({ modes, draft }));
		drawFields(formFields({ modes, draft, models }, setupAction()));
	};

	const loadModels = async (): Promise<void> => {
		const query = modelsQuery({ modes, draft });

		if (query === asked) {
			return;
		}

		asked = query;
		models = query === undefined ? undefined : { state: "loading" };

		if (query === undefined) {
			return;
		}

		const result = await read<ModelOptions>(request, `/models?${query}`);

		if (asked !== query) {
			return;
		}

		models = result.ok ? { state: "read", ...result.value } : { state: "read", ok: false, error: result.error, warnings: [] };
		draft = withModels(draft, models);
		draw();
	};

	const change = (next: Draft): void => {
		draft = next;
		clearErrors();
		void loadModels();
		draw();
	};

	const close = (): void => {
		root.hidden = true;
		covered.inert = false;
		asked = undefined;

		if (opener instanceof HTMLElement && opener.isConnected) {
			opener.focus();
		}
	};

	// With no applied setup, the form starts on the saved one, which it reads
	// beside the run modes. A saved setup that can't be read leaves the choice
	// blank.
	const readModes = async (): Promise<void> => {
		const applied = hasApplied(status ?? NONE_APPLIED);
		const [result, saved] = await Promise.all([read<RunModeOption[]>(request, "/setup-options"), applied ? undefined : read<SavedSetup>(request, "/saved-setup")]);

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
		radios.replaceChildren(...modeRadios(document, modes, (mode) => change(withMode(draft, modes, mode))));
		change(withMode(draft, modes, draft.mode));
		radios.querySelector<HTMLInputElement>("input:checked")?.focus();
	};

	const readinessChanged = async (): Promise<void> => {
		const result = await read<RunModeOption[]>(request, "/setup-options");

		if (root.hidden) {
			return;
		}

		if (!result.ok) {
			refusal.textContent = result.error;

			return;
		}

		modes = result.value;
		asked = undefined;
		void loadModels();
		draw();
	};

	// A changed key goes first, so the saved setup plays on it. The bridge
	// checks the choice again, and names the field each refusal is about.
	const send = async (): Promise<void> => {
		if (save.button.disabled) {
			return;
		}

		clearErrors();

		if (!await key.apply()) {
			return;
		}

		const { errors, problems } = await postCall(request, "/setup", { ...choiceOf(draft), save: true });

		if (errors.length === 0) {
			close();

			return;
		}

		for (const [name, message] of Object.entries(problems)) {
			const field = PROBLEM_FIELDS[name];

			if (field !== undefined) {
				fields[field].error.textContent = message;
			}
		}

		const fieldMessages = new Set(Object.entries(problems).filter(([name]) => PROBLEM_FIELDS[name] !== undefined).map(([, message]) => message));

		refusal.textContent = errors.filter((message) => !fieldMessages.has(message)).join(" ");
	};

	fields.provider.select.addEventListener("change", () => change(withProvider(draft, fields.provider.select.value as Provider | "")));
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
	form.append(textElement(document, "h2", "", "Set up the built-in agent"), modeSet, fields.provider.wrap, key.wrap, signIn.wrap, fields.model.wrap, fields.effort.wrap, refusal, buttons);
	root.classList.add("setup-form");
	root.tabIndex = -1;
	root.hidden = true;
	root.replaceChildren(form);

	return {
		open: () => {
			opener = document.activeElement;
			modes = [];
			models = undefined;
			asked = undefined;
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

			// Only Save follows the status, so a select stays as the user
			// left it while a run sends a status with each model call.
			save.setAction(formFields({ modes, draft, models }, setupAction()).save);
		},
	};
}
