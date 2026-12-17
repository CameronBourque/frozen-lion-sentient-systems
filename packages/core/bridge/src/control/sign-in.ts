// Plan sign-in: docs/design/core/bridge-window/control/setup.md#sign-in

import type { Config, Provider } from "../config.js";
import { saveKeepPlanSignIn } from "../load-config.js";
import type { Logger } from "../log.js";
import type { ProviderDef, SignIn } from "../model/providers/provider.js";
import type { ControlResult } from "./actions.js";
import type { SetupContext } from "./setup.js";

export interface PlanSignInContext {
	config: Config;
	path: string;
	providers: ProviderDef[];
	logger: Pick<Logger, "warn">;
}

export interface SignInCalls {
	signIn: (provider: Provider) => Promise<ControlResult>;
	setKeepSignIn: (keep: boolean) => void;
	keepSignIn: () => boolean;
}

function planSignInOf(providers: ProviderDef[], provider: Provider): SignIn | undefined {
	const modes = providers.find(({ name }) => name === provider)?.modes ?? {};

	return Object.values(modes).find((mode) => mode.signIn !== undefined)?.signIn;
}

function noPlanReason(provider: Provider): string {
	return `${provider} has no plan to sign in to`;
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

export function signInCalls(context: Omit<SetupContext, "limits">): SignInCalls {
	const { store, config, providers, lists } = context;

	const signIn = async (provider: Provider): Promise<ControlResult> => {
		const action = store.status().actions["sign-in"];

		if (!action.acts) {
			return { ok: false, errors: [action.reason] };
		}

		if (planSignInOf(providers, provider) === undefined) {
			return { ok: false, errors: [noPlanReason(provider)] };
		}

		store.set({ signIn: { state: "waiting" } });

		const result = await signInToPlan(context, provider);

		// A sign-in, even one that fails, may change the tokens a list needs.
		lists.forget();
		store.set({ signIn: result.ok ? { state: "none" } : { state: "failed", provider, error: result.errors.join(" ") } });

		return result;
	};

	// The tokens stay where they are, so the lists and the status keep theirs.
	return { signIn, setKeepSignIn: (keep) => keepPlanSignIn(context, keep), keepSignIn: () => config.keepPlanSignIn === true };
}
