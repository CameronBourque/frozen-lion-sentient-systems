// The setup form's sign-in: the provider's button, the keep checkbox, which
// saves on each change, and the wait for the browser, with why it failed.
// docs/design/core/bridge-window/page/setup-form.md has the design.

import type { Action } from "../../../bridge/src/control/actions.js";
import type { SignInState } from "../../../bridge/src/control/runs.js";
import { actionButton } from "./action-button.js";
import { type BridgeRequest, postCall, read } from "./bridge.js";
import type { SignInView } from "./setup-fields.js";

export interface SignInField {
	wrap: HTMLElement;
	// Shows the sign-in for the view, or hides it with undefined. The first
	// show after a reset reads the saved keep answer.
	show(view: SignInView | undefined): void;
	// The status's sign-in, and the sign-in action, which is off while one
	// waits or a run plays.
	setStatus(signIn: SignInState, action: Action): void;
	// Reads the keep answer again at the next show, as each open of the form
	// does.
	reset(): void;
}

const WAITING = "Waiting for the browser. Finish the sign-in there";
const SIGNED_IN = "Signed in";
const SIGNED_IN_NOW = "Signed in for this session only";

// The note says what the sign-in is doing, and the error why it failed: the
// bridge's refusal, which comes at once, or the status's failure for the
// provider, which comes after the browser.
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

	// The bridge moves the plan's tokens on or off the disk at once. The
	// checkbox is off while its change posts, so one change goes at a time, and
	// a change the bridge didn't take goes back, and says why.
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
