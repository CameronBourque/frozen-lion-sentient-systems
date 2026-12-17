// API key field: docs/design/core/bridge-window/page/setup-form.md

import type { Provider } from "../../../bridge/src/config.js";
import { type BridgeRequest, postCall, read } from "./bridge.js";

export interface KeyField {
	wrap: HTMLElement;
	// undefined hides the field.
	show(provider: Provider | undefined): void;
	reset(): void;
	// True once the bridge holds the key, or there is nothing to send.
	apply(): Promise<boolean>;
	clearError(): void;
	// Apart from the field's own errors, so neither hides the other.
	setListError(text: string): void;
}

const SVG = "http://www.w3.org/2000/svg";

function eyeIcon(document: Document): { icon: SVGSVGElement; slash: SVGLineElement } {
	const icon = document.createElementNS(SVG, "svg");
	const outline = document.createElementNS(SVG, "path");
	const pupil = document.createElementNS(SVG, "circle");
	const slash = document.createElementNS(SVG, "line");

	for (const [name, value] of [["viewBox", "0 0 24 24"], ["width", "16"], ["height", "16"], ["fill", "none"], ["stroke", "currentColor"], ["stroke-width", "2"], ["aria-hidden", "true"]]) {
		icon.setAttribute(name, value);
	}

	outline.setAttribute("d", "M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z");
	pupil.setAttribute("cx", "12");
	pupil.setAttribute("cy", "12");
	pupil.setAttribute("r", "3");

	for (const [name, value] of [["x1", "3"], ["y1", "3"], ["x2", "21"], ["y2", "21"]]) {
		slash.setAttribute(name, value);
	}

	icon.append(outline, pupil, slash);

	return { icon, slash };
}

// Each send waits for the one before, so a Save sends the key first.
export function keyField(document: Document, request: BridgeRequest, onSet: () => Promise<void>): KeyField {
	const wrap = document.createElement("label");
	const row = document.createElement("div");
	const input = document.createElement("input");
	const toggle = document.createElement("button");
	const { icon, slash } = eyeIcon(document);
	const error = document.createElement("span");
	const listError = document.createElement("span");
	const question = document.createElement("span");
	let provider: Provider | undefined;
	let held = "";
	let work = Promise.resolve(true);

	const setMasked = (masked: boolean): void => {
		input.type = masked ? "password" : "text";
		toggle.setAttribute("aria-pressed", String(!masked));
		toggle.title = masked ? "Show the API key" : "Hide the API key";
		toggle.setAttribute("aria-label", toggle.title);
		slash.style.display = masked ? "none" : "";
	};

	const readKey = async (target: Provider): Promise<void> => {
		const result = await read<{ key: string }>(request, `/api-key?${new URLSearchParams({ provider: target }).toString()}`);

		if (provider !== target) {
			return;
		}

		held = result.ok ? result.value.key : "";
		input.value = held;
		input.disabled = false;
		error.textContent = result.ok ? "" : result.error;
	};

	const send = async (): Promise<boolean> => {
		const target = provider;
		const key = input.value.trim();

		if (target === undefined || wrap.hidden || key === held) {
			return true;
		}

		const { errors } = await postCall(request, "/api-key", { provider: target, key });

		error.textContent = errors.join(" ");

		if (errors.length > 0) {
			return false;
		}

		held = key;
		await onSet();

		return true;
	};

	const apply = (): Promise<boolean> => {
		work = work.then(send);

		return work;
	};

	question.className = "question";
	question.textContent = "API key";
	input.name = "apiKey";
	input.autocomplete = "off";
	input.spellcheck = false;
	input.placeholder = "Paste the provider's API key";
	toggle.type = "button";
	toggle.className = "key-toggle";
	toggle.append(icon);
	toggle.addEventListener("click", () => setMasked(input.type === "text"));
	row.className = "key-row";
	row.append(input, toggle);
	error.className = "field-error";
	listError.className = "field-error";
	wrap.className = "field";
	wrap.hidden = true;
	wrap.append(question, row, error, listError);
	setMasked(true);
	// Enter sends the key too, in place of submitting the form.
	input.addEventListener("change", () => void apply());
	input.addEventListener("keydown", (event) => {
		if (event.key === "Enter") {
			event.preventDefault();
			void apply();
		}
	});

	return {
		wrap,
		show: (next) => {
			wrap.hidden = next === undefined;

			if (next === undefined) {
				provider = undefined;

				return;
			}

			if (next === provider) {
				return;
			}

			provider = next;
			held = "";
			input.value = "";
			input.disabled = true;
			error.textContent = "";
			setMasked(true);
			void readKey(next);
		},
		reset: () => {
			provider = undefined;
			error.textContent = "";
			setMasked(true);
		},
		apply,
		clearError: () => {
			error.textContent = "";
		},
		setListError: (text) => {
			listError.textContent = text;
		},
	};
}
