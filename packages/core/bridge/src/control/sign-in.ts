// Saves whether to keep a plan's sign-in, then signs in to the provider's
// plan, for the control layer and npm run ask.
// docs/design/core/bridge-window/control/setup.md#sign-in has the design.

import type { Config, Provider } from "../config.js";
import { saveKeepPlanSignIn } from "../load-config.js";
import type { Logger } from "../log.js";
import type { ProviderDef, SignInResult } from "../model/providers/provider.js";

// config is the config file's, which gets the answer once it is saved.
export interface PlanSignInContext {
	config: Config;
	path: string;
	providers: ProviderDef[];
	logger: Pick<Logger, "warn">;
}

// The answer saves first, so a sign-in that fails still keeps it. A save that
// fails still signs in, and keeps the tokens as asked for this session.
export async function signInToPlan({ config, path, providers, logger }: PlanSignInContext, provider: Provider, keep: boolean): Promise<SignInResult> {
	const modes = providers.find(({ name }) => name === provider)?.modes ?? {};
	const planSignIn = Object.values(modes).find((mode) => mode.signIn !== undefined)?.signIn;

	if (planSignIn === undefined) {
		return { ok: false, error: `${provider} has no plan to sign in to` };
	}

	const error = saveKeepPlanSignIn(path, keep);

	if (error === undefined) {
		config.keepPlanSignIn = keep;
	} else {
		logger.warn("sign_in_warning", error);
	}

	const result = await planSignIn.run({ keep });

	return result.ok ? { ok: true } : { ok: false, error: result.error };
}
