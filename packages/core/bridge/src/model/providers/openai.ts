// OpenAI: docs/design/core/run-modes/providers.md

import { createOpenAI } from "@ai-sdk/openai";
import { APICallError, type LanguageModelMiddleware, wrapLanguageModel } from "ai";
import { z } from "zod";
import { type Cache, USAGE_LIMIT_CODE, hasCode } from "../client.js";
import type { Lister } from "../list-models.js";
import type { Logger } from "../../log.js";
import { openBrowser } from "../sign-in/browser.js";
import { signIn } from "../sign-in/openai.js";
import { type OpenAITokens, type TokenIo, openAITokens } from "../sign-in/openai-tokens.js";
import { apiKeyMode } from "./api-key.js";
import { type Credential, credentialMode } from "./mode.js";
import type { CallModeSupport, ProviderDef } from "./provider.js";

// Dated snapshots double the menu: YYYY-MM-DD, or MMDD with -preview.
const FULL_DATE = String.raw`\d{4}-\d{2}-\d{2}`;
const MONTH_AND_DAY = String.raw`\d{4}`;
const DATED = new RegExp(`-(${FULL_DATE}|${MONTH_AND_DAY})(-preview)?$`);

const OPENAI_API_URL = "https://api.openai.com/v1";

const API_KEY_PAGE = z.object({
	data: z.array(z.object({ id: z.string(), created: z.number() })),
});

// OpenAI lists every model in one page.
const API_KEY_LISTER: Lister = {
	url: `${OPENAI_API_URL}/models`,
	headers: (credential) => ({ Authorization: `Bearer ${credential}` }),
	parse: (body) => ({
		models: API_KEY_PAGE.parse(body).data
			.filter(({ id }) => !DATED.test(id))
			.sort((a, b) => b.created - a.created)
			.map(({ id }) => ({ id, name: id })),
	}),
};

const SUBSCRIPTION_PAGE = z.object({
	models: z.array(z.object({ slug: z.string(), display_name: z.string(), visibility: z.string() })),
});

// A model the plan doesn't mark "list" isn't for the user to pick.
const SUBSCRIPTION_LISTER: Lister = {
	url: API_KEY_LISTER.url,
	headers: API_KEY_LISTER.headers,
	parse: (body) => ({
		models: SUBSCRIPTION_PAGE.parse(body).models
			.filter(({ visibility }) => visibility === "list")
			.map(({ slug, display_name }) => ({ id: slug, name: display_name })),
	}),
};

// Calls with one cache key go to one cache; without one they may miss.
const openAICache: Cache = (key) => key === undefined ? {} : { call: { openai: { promptCacheKey: key } } };

// A plan ignores the body's key unless sent as session-id, as Codex does.
const subscriptionCache: Cache = (key) => key === undefined ? {} : { ...openAICache(key), headers: { "session-id": key } };

export type Send = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function withToken(init: RequestInit | undefined, token: string): RequestInit {
	const headers = new Headers(init?.headers);

	headers.set("Authorization", `Bearer ${token}`);

	return { ...init, headers };
}

// The SDK reads the key each request, and a game outlasts a token.
async function currentToken(tokens: OpenAITokens): Promise<string> {
	const current = await tokens.secret();

	if (!current.ok) {
		throw new Error(current.error);
	}

	return current.secret;
}

// A 401 refreshes once and sends again, unless the refresh fails.
function subscriptionFetch(tokens: OpenAITokens, send: Send): Send {
	return async (input, init) => {
		const response = await send(input, init);

		if (response.status !== 401) {
			return response;
		}

		const rejected = new Headers(init?.headers).get("Authorization")?.replace(/^Bearer /, "") ?? "";
		const fresh = await tokens.refreshAfterRefusal(rejected);

		return fresh.ok ? send(input, withToken(init, fresh.secret)) : response;
	};
}

// The plan rejects system messages; a usage limit fails each retry.
const SUBSCRIPTION_MIDDLEWARE: LanguageModelMiddleware = {
	transformParams: ({ params }) => Promise.resolve({
		...params,
		prompt: params.prompt.filter(({ role }) => role !== "system"),
		providerOptions: {
			...params.providerOptions,
			openai: {
				...params.providerOptions?.openai,
				store: false,
				instructions: params.prompt.flatMap((message) => message.role === "system" ? [message.content] : []).join("\n\n"),
			},
		},
	}),
	wrapStream: async ({ doStream }) => {
		try {
			return await doStream();
		} catch (error) {
			if (hasCode(USAGE_LIMIT_CODE)(error)) {
				throw new APICallError({ ...error, message: error.message, isRetryable: false });
			}

			throw error;
		}
	},
};

function subscriptionCredential(tokens: OpenAITokens): Credential<OpenAITokens> {
	return {
		ready: () => tokens.signedIn() ? { ok: true } : { ok: false, reason: "Not signed in to a ChatGPT plan" },
		source: () => tokens,
		secret: (store) => store.secret(),
	};
}

// Fixed, so OPENAI_BASE_URL can't send the plan's token elsewhere.
function subscriptionMode(tokens: OpenAITokens, send: Send): CallModeSupport {
	const factory = (store: OpenAITokens) => (modelId: string) => wrapLanguageModel({
		model: createOpenAI({ baseURL: OPENAI_API_URL, apiKey: () => currentToken(store), fetch: subscriptionFetch(store, send) })(modelId),
		middleware: SUBSCRIPTION_MIDDLEWARE,
	});

	return credentialMode("openai", "subscription", subscriptionCredential(tokens), factory, SUBSCRIPTION_LISTER, subscriptionCache);
}

export function openai(folder: string, log: Pick<Logger, "info" | "warn">, keep: boolean, plan: { tokens?: OpenAITokens; send?: Send } = {}): ProviderDef {
	const io: TokenIo = { post: fetch, now: Date.now, log };
	const tokens = plan.tokens ?? openAITokens(folder, io, keep);

	return {
		name: "openai",
		modes: {
			"api-key": apiKeyMode("openai", (apiKey) => createOpenAI({ apiKey }), API_KEY_LISTER, openAICache),
			subscription: {
				...subscriptionMode(tokens, plan.send ?? fetch),
				signIn: {
					label: "Continue with ChatGPT",
					run: () => signIn(tokens, { ...io, get: (url) => fetch(url), openBrowser: (url) => openBrowser(url) }),
					setKeep: tokens.setKeep,
				},
			},
		},
	};
}
