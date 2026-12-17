// Limits frame: docs/design/core/bridge-window/page/frames.md

import type { Action } from "../../../bridge/src/control/actions.js";
import { LIMIT_ROW_NAMES, fieldValue, limitAppliesTo, limitOf, limitRow, refusalText, shownValue, typedValue } from "../../../bridge/src/control/views/limit-rows.js";
import type { LimitName, LimitsStatus } from "../../../bridge/src/control/limits.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, call } from "./bridge.js";
import type { SidebarFrame } from "./sidebar.js";

function textElement(document: Document, tag: string, className: string, text = ""): HTMLElement {
	const element = document.createElement(tag);

	element.className = className;
	element.textContent = text;

	return element;
}

interface LimitsForm {
	form: HTMLFormElement;
	open(limits: LimitsStatus): void;
	setAction(action: Action): void;
	setPriced(priced: boolean): void;
}

// Only a changed field is sent, so an untouched limit gets no override.
function limitsForm(document: Document, request: BridgeRequest, close: () => void): LimitsForm {
	const form = document.createElement("form");
	const refusal = textElement(document, "p", "refusal");
	const starts = new Map<LimitName, string>();
	const fields = LIMIT_ROW_NAMES.map((name) => {
		const label = document.createElement("label");
		const input = document.createElement("input");
		const error = textElement(document, "span", "field-error");

		input.type = "text";
		input.name = name;
		input.inputMode = "decimal";
		input.placeholder = "no limit";
		label.className = "field";
		label.append(textElement(document, "span", "question", limitRow(name).question), input, error);

		return { name, label, input, error };
	});
	const use = actionButton(document, "Use for this session");
	const save = actionButton(document, "Save as default");
	const cancel = textElement(document, "button", "", "Cancel") as HTMLButtonElement;

	const showErrors = (errors: string[]): void => {
		for (const { name, error } of fields) {
			error.textContent = refusalText(errors.filter((message) => limitOf(message) === name));
		}

		refusal.textContent = refusalText(errors.filter((message) => limitOf(message) === undefined));
	};

	// JSON would send a non-number as null, so refuse it here.
	const send = async (saving: boolean): Promise<void> => {
		const changes: Partial<Record<LimitName, number>> = {};
		const errors: string[] = [];

		for (const { name, input, error } of fields) {
			error.textContent = "";

			if (input.value !== starts.get(name)) {
				const value = typedValue(input.value);

				if (Number.isNaN(value)) {
					errors.push(`${name}: not a number`);
				} else {
					changes[name] = value;
				}
			}
		}

		refusal.textContent = "";

		if (errors.length === 0 && Object.keys(changes).length === 0) {
			close();

			return;
		}

		const refused = errors.length > 0 ? errors : (await call(request, "limits", { ...changes, save: saving })).errors;

		if (refused.length === 0) {
			close();
		} else {
			showErrors(refused);
		}
	};

	use.button.type = "submit";
	save.button.addEventListener("click", () => void send(true));
	cancel.type = "button";
	cancel.addEventListener("click", close);
	form.className = "limits-form";
	form.hidden = true;
	form.addEventListener("submit", (event) => {
		event.preventDefault();
		void send(false);
	});
	form.addEventListener("keydown", (event) => {
		if (event.key === "Escape") {
			close();
		}
	});

	const buttons = document.createElement("div");

	buttons.className = "form-buttons";
	buttons.append(use.button, save.button, cancel);
	form.append(...fields.map(({ label }) => label), refusal, buttons);

	return {
		form,
		open: (limits) => {
			refusal.textContent = "";

			for (const { name, input, error } of fields) {
				starts.set(name, fieldValue(limits, name));
				input.value = starts.get(name) as string;
				error.textContent = "";
			}

			form.hidden = false;
			fields[0].input.focus();
		},
		setAction: (action) => {
			use.setAction(action);
			save.setAction(action);
		},
		// A hidden field keeps its start value, so it is never sent.
		setPriced: (priced) => {
			for (const { name, label } of fields) {
				label.hidden = !limitAppliesTo(name, priced);
			}
		},
	};
}

// The sidebar is too narrow for label and value on one line.
function limitRows(document: Document, limits: LimitsStatus, name: LimitName, useConfigValue: (name: LimitName) => HTMLButtonElement): HTMLElement[] {
	const term = textElement(document, "dt", "", limitRow(name).label);
	const detail = textElement(document, "dd", "", shownValue(limits, name));

	if (limits.overrides.includes(name)) {
		detail.append(textElement(document, "span", "override", "set for this session"), useConfigValue(name));
	}

	return [term, detail];
}

// The form stays open across statuses, keeping what the user typed.
export function limitsFrame(document: Document, request: BridgeRequest): SidebarFrame {
	const list = document.createElement("dl");
	const refusal = textElement(document, "p", "refusal");
	const change = actionButton(document, "Change limits");
	let limits: LimitsStatus | undefined;

	const close = (): void => {
		edit.form.hidden = true;
		list.hidden = false;
		change.button.hidden = false;
		change.button.focus();
	};

	const edit = limitsForm(document, request, close);

	const useConfigValue = (action: Action) => (name: LimitName): HTMLButtonElement => {
		const { button, setAction } = actionButton(document, "Reset to default");

		button.className = "reset-to-default";
		setAction(action);
		button.addEventListener("click", () => void call(request, "use-config-value", { name }).then(({ errors }) => {
			refusal.textContent = errors.join(" ");
		}));

		return button;
	};

	list.className = "limits";
	change.button.addEventListener("click", () => {
		list.hidden = true;
		change.button.hidden = true;
		refusal.textContent = "";
		edit.open(limits as LimitsStatus);
	});

	return {
		title: "Limits",
		body: [list, refusal, change.button, edit.form],
		setStatus: (status) => {
			const action = status.actions.limits;

			limits = status.limits;
			refusal.textContent = "";
			const priced = status.model?.priced ?? false;

			list.replaceChildren(...LIMIT_ROW_NAMES.filter((name) => limitAppliesTo(name, priced)).flatMap((name) => limitRows(document, status.limits, name, useConfigValue(action))));
			change.setAction(action);
			edit.setAction(action);
			edit.setPriced(priced);
		},
	};
}
