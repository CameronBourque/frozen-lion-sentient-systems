// The shape every provider has: the run modes it supports, and what each mode
// does. docs/design/core/run-modes/providers.md has the design.

import type { LanguageModel } from "ai";
import type { AgentRunner } from "../../agents/runners/shared.js";
import type { Config, Provider } from "../../config.js";
import type { Cache, CallMode } from "../client.js";
import type { Fetch, ListResult } from "../list-models.js";
import type { RunMode } from "../run-modes.js";
import type { SecretResult } from "./mode.js";

export type Ready =
	| { ok: true }
	| { ok: false; reason: string };

export type ModelResult =
	| { ok: true; model: LanguageModel }
	| { ok: false; error: string };

export type BuiltRunner =
	| { ok: true; runner: AgentRunner }
	| { ok: false; error: string };

// A plan mode's sign-in: its row in the provider menu, and what picking it
// runs, and setKeep, which writes the plan's tokens to disk, or takes them off
// it, at once, with no sign-in.
export interface SignIn {
	label: string;
	run: () => Promise<SecretResult>;
	setKeep: (keep: boolean) => void;
}

// Which login a mode with a plan login plays on: the plan's, or the
// provider's API key.
export const SIGN_IN_CHOICES = ["plan", "api-key"] as const;

export type SignInChoice = typeof SIGN_IN_CHOICES[number];

// A plan login that a mode can play on beside the provider's API key: its row
// in the Sign-in menu, a check that the user is logged in, and use, which
// tells the mode which login the user picked.
export interface PlanLogin {
	label: string;
	check: () => Promise<Ready>;
	use: (choice: SignInChoice) => void;
}

export interface ModeSupport {
	ready: (config: Config) => Ready;
	// Only in a mode that signs in through the browser.
	signIn?: SignIn;
	// Only in a mode that can play on a plan's own login.
	planLogin?: PlanLogin;
	listModels: (config: Config, fetchPage?: Fetch) => Promise<ListResult>;
	// Plays the agents' turns with the model in config.model.
	runner: (config: Config) => BuiltRunner;
}

// A mode the model client calls also builds the model on its own, for a
// single call, and has its provider's cache options, if any.
export interface CallModeSupport extends ModeSupport {
	model: (config: Config, modelId: string) => ModelResult;
	cache?: Cache;
}

export type ModeSupports = { [Mode in RunMode]?: Mode extends CallMode ? CallModeSupport : ModeSupport };

export interface ProviderDef {
	name: Provider;
	// A run mode missing here isn't available for the provider.
	modes: ModeSupports;
}
