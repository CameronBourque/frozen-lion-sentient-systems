// Keeps a plan's sign-in on this computer or not, and signs in to the
// provider's plan, for the control layer and npm run ask.
// docs/design/core/bridge-window/control/setup.md#sign-in has the design.

import type { Config, Provider } from "../config.js";
import { saveKeepPlanSignIn } from "../load-config.js";
import type { Logger } from "../log.js";
import type { ProviderDef, SignIn } from "../model/providers/provider.js";
import type { ControlResult } from "./actions.js";

// config is the config file's, which gets the answer once it is saved.
export interface PlanSignInContext {
	config: Config;
	path: string;
	providers: ProviderDef[];
	logger: Pick<Logger, "warn">;
}

// The sign-in of the provider's mode that signs in through the browser, when
// it has one.
export function planSignInOf(providers: ProviderDef[], provider: Provider): SignIn | undefined {
	const modes = providers.find(({ name }) => name === provider)?.modes ?? {};

	return Object.values(modes).find((mode) => mode.signIn !== undefined)?.signIn;
}

// Saves the answer and moves every plan's tokens on or off the disk at once,
// since the answer is one for all plans. A save that fails still moves the
// tokens, for this session only, and the config in memory keeps the old answer.
export function keepPlanSignIn({ config, path, providers, logger }: PlanSignInContext, keep: boolean): void {
	const error = saveKeepPlanSignIn(path, keep);

	if (error === undefined) {
		config.keepPlanSignIn = keep;
	} else {
		logger.warn("sign_in_warning", error);
	}

	providers.forEach(({ name }) => planSignInOf(providers, name)?.setKeep(keep));
}

// Runs the sign-in, and logs why one that fails or throws failed, so each
// front end shows the reason from the log. The window's reply to a sign-in
// comes before the browser does. The tokens save as keepPlanSignIn last set.
export async function signInToPlan({ providers, logger }: Pick<PlanSignInContext, "providers" | "logger">, provider: Provider): Promise<ControlResult> {
	const planSignIn = planSignInOf(providers, provider);

	if (planSignIn === undefined) {
		return { ok: false, errors: [noPlanReason(provider)] };
	}

	const result = await planSignIn.run().catch((error: unknown) => ({ ok: false as const, error: `The sign-in failed: ${String(error)}` }));

	if (result.ok) {
		return { ok: true };
	}

	logger.warn("sign_in_failed", result.error);

	return { ok: false, errors: [result.error] };
}

export function noPlanReason(provider: Provider): string {
	return `${provider} has no plan to sign in to`;
}
