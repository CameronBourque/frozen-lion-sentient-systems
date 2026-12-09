// The setup choices that the console's picker and the window's form both
// offer: the run modes, the providers in each, and the sign-ins.
// docs/design/core/picker.md has the design.

import type { Config, Provider } from "../config.js";
import { type ProviderDef, RUN_MODES, type Ready, type RunMode, type SignInChoice } from "./providers/provider.js";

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
