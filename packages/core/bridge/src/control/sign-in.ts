// Saves whether to keep a plan's sign-in, then signs in to the provider's
// plan, for the control layer and npm run ask.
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

// Runs the sign-in, and logs why one that fails or throws failed, so each
// front end shows the reason from the log. The window's reply to a sign-in
// comes before the browser does.
async function runSignIn(planSignIn: SignIn, keep: boolean, logger: Pick<Logger, "warn">): Promise<ControlResult> {
	const result = await planSignIn.run({ keep }).catch((error: unknown) => ({ ok: false as const, error: `The sign-in failed: ${String(error)}` }));

	if (result.ok) {
		return { ok: true };
	}

	logger.warn("sign_in_failed", result.error);

	return { ok: false, errors: [result.error] };
}

// The answer saves first, so a sign-in that fails still keeps it. A save that
// fails still signs in, and keeps the tokens as asked for this session.
export async function signInToPlan({ config, path, providers, logger }: PlanSignInContext, provider: Provider, keep: boolean): Promise<ControlResult> {
	const planSignIn = planSignInOf(providers, provider);

	if (planSignIn === undefined) {
		return { ok: false, errors: [noPlanReason(provider)] };
	}

	const error = saveKeepPlanSignIn(path, keep);

	if (error === undefined) {
		config.keepPlanSignIn = keep;
	} else {
		logger.warn("sign_in_warning", error);
	}

	return runSignIn(planSignIn, keep, logger);
}

export function noPlanReason(provider: Provider): string {
	return `${provider} has no plan to sign in to`;
}
