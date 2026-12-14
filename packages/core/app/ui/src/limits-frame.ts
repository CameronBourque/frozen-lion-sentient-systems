// The sidebar's Limits frame: each limit with its value, and Change limits,
// which opens a field for each one.
// docs/design/core/bridge-window/page/frames.md has the design.

import type { Action } from "../../../bridge/src/control/actions.js";
import { LIMIT_ROW_NAMES, fieldValue, limitAppliesTo, limitOf, limitRow, refusalText, shownValue, typedValue } from "../../../bridge/src/control/limit-rows.js";
import type { LimitName, LimitsStatus } from "../../../bridge/src/control/limits.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, post } from "./bridge.js";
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

// A field for each limit, labeled with its question, and the buttons that set
// the changed fields for this session or save them, or close the form. A field
// starts at a value that, sent back, sets the limit that applies now, so only
// a field the user changed is sent, and an untouched limit gets no override.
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

	// Each refused value's rule goes under its field, and every other error
	// under the fields.
	const showErrors = (errors: string[]): void => {
		for (const { name, error } of fields) {
			error.textContent = refusalText(errors.filter((message) => limitOf(message) === name));
		}

		refusal.textContent = refusalText(errors.filter((message) => limitOf(message) === undefined));
	};

	// A field that isn't a number is refused here with its limit's rule, since
	// JSON would send it as null.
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

		const refused = errors.length > 0 ? errors : await post(request, "/limits", { ...changes, save: saving });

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

// The label, then the value under it, since the sidebar is too narrow for
// both on one line. A limit set for this session has a mark, and a button
// that removes the override.
function limitRows(document: Document, limits: LimitsStatus, name: LimitName, useConfigValue: (name: LimitName) => HTMLButtonElement): HTMLElement[] {
	const term = textElement(document, "dt", "", limitRow(name).label);
	const detail = textElement(document, "dd", "", shownValue(limits, name));

	if (limits.overrides.includes(name)) {
		detail.append(textElement(document, "span", "override", "set for this session"), useConfigValue(name));
	}

	return [term, detail];
}

// The list is empty until the first status, and each status replaces it.
// Change limits and each button follow the limits action, and the form stays
// open across statuses, so a status never clears what the user typed. The
// cost limits show only while the applied model has a price.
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
		button.addEventListener("click", () => void post(request, "/use-config-value", { name }).then((errors) => {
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
