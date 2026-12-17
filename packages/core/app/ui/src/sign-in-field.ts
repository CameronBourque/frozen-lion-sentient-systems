// Sign-in field: docs/design/core/bridge-window/page/setup-form.md

import type { Action } from "../../../bridge/src/control/actions.js";
import type { SignInState } from "../../../bridge/src/control/session-store.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, postCall, read } from "./bridge.js";
import type { SignInView } from "./setup-fields.js";

export interface SignInField {
	wrap: HTMLElement;
	// The first show after a reset reads the saved keep answer.
	show(view: SignInView | undefined): void;
	setStatus(signIn: SignInState, action: Action): void;
	reset(): void;
}

const WAITING = "Waiting for the browser. Finish the sign-in there";
const SIGNED_IN = "Signed in";
const SIGNED_IN_NOW = "Signed in for this session only";

export function signInField(document: Document, request: BridgeRequest): SignInField {
	const wrap = document.createElement("div");
	const question = document.createElement("span");
	const row = document.createElement("div");
	const button = actionButton(document, "");
	const keepLabel = document.createElement("label");
	const keep = document.createElement("input");
	const note = document.createElement("span");
	const error = document.createElement("span");
	let view: SignInView | undefined;
	let state: SignInState = { state: "none" };
	let refused = "";
	let keepRead = false;

	const draw = (): void => {
		const waiting = state.state === "waiting";
		const failed = state.state === "failed" && state.provider === view?.provider ? state.error : "";

		button.button.textContent = view?.signedIn === true ? "Sign in again" : view?.label ?? "";
		note.textContent = waiting ? WAITING : view?.signedIn === true ? signedInNote() : "";
		error.textContent = waiting ? "" : refused || failed;
	};

	const signedInNote = (): string => keep.checked ? SIGNED_IN : SIGNED_IN_NOW;

	const readKeep = async (): Promise<void> => {
		const result = await read<{ keep: boolean }>(request, "/keep-sign-in");

		keep.checked = result.ok && result.value.keep;
		keep.disabled = false;
		draw();
	};

	// One change at a time; one the bridge didn't take goes back.
	const saveKeep = async (): Promise<void> => {
		refused = "";
		keep.disabled = true;
		draw();

		const { errors } = await postCall(request, "/keep-sign-in", { keep: keep.checked });

		keep.disabled = false;

		if (errors.length > 0) {
			keep.checked = !keep.checked;
			refused = errors.join(" ");
		}

		draw();
	};

	const signIn = async (): Promise<void> => {
		if (view === undefined) {
			return;
		}

		refused = "";
		draw();

		const { errors } = await postCall(request, "/sign-in", { provider: view.provider });

		refused = errors.join(" ");
		draw();
	};

	question.className = "question";
	question.textContent = "Sign-in";
	keep.type = "checkbox";
	keep.name = "keep";
	keep.disabled = true;
	keepLabel.className = "keep-sign-in";
	keepLabel.append(keep, "Keep me signed in on this computer");
	keep.addEventListener("change", () => void saveKeep());
	button.button.addEventListener("click", () => void signIn());
	row.className = "sign-in-row";
	row.append(button.button, keepLabel);
	note.className = "field-note";
	error.className = "field-error";
	wrap.className = "field";
	wrap.hidden = true;
	wrap.append(question, row, note, error);

	return {
		wrap,
		show: (next) => {
			wrap.hidden = next === undefined;

			if (next?.provider !== view?.provider) {
				refused = "";
			}

			view = next;

			if (next !== undefined && !keepRead) {
				keepRead = true;
				void readKeep();
			}

			draw();
		},
		setStatus: (next, action) => {
			state = next;
			button.setAction(action);
			draw();
		},
		reset: () => {
			keepRead = false;
			refused = "";
		},
	};
}
