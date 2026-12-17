// Plan sign-in: docs/design/core/bridge-window/control/setup.md#sign-in

import type { Config, Provider } from "../config.js";
import { saveKeepPlanSignIn } from "../load-config.js";
import type { Logger } from "../log.js";
import type { ProviderDef, SignIn } from "../model/providers/provider.js";
import type { ControlResult } from "./actions.js";

export interface PlanSignInContext {
	config: Config;
	path: string;
	providers: ProviderDef[];
	logger: Pick<Logger, "warn">;
}

export function planSignInOf(providers: ProviderDef[], provider: Provider): SignIn | undefined {
	const modes = providers.find(({ name }) => name === provider)?.modes ?? {};

	return Object.values(modes).find((mode) => mode.signIn !== undefined)?.signIn;
}

export function keepPlanSignIn({ config, path, providers, logger }: PlanSignInContext, keep: boolean): void {
	const error = saveKeepPlanSignIn(path, keep);

	if (error === undefined) {
		config.keepPlanSignIn = keep;
	} else {
		logger.warn("sign_in_warning", error);
	}

	providers.forEach(({ name }) => planSignInOf(providers, name)?.setKeep(keep));
}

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
