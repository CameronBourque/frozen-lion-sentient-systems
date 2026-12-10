// Keeps the ChatGPT plan's tokens, in auth/openai.json beside the config file
// or in memory only, and refreshes the access token before it runs out.
// docs/design/core/run-modes/subscription-token.md has the design.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { replaceFile } from "../../files/replace-file.js";
import type { Logger } from "../../log.js";
import type { SecretResult } from "../providers/mode.js";

const TOKEN_URL = "https://auth.openai.com/api/accounts/oauth/token";

export const RESOURCE = "https://api.openai.com/v1";

const SCHEMA_VERSION = 1;
const REFRESH_MARGIN_MS = 60_000;
const NOT_SIGNED_IN = "Not signed in to a ChatGPT plan";

// OpenAI's refresh errors that mean the refresh token is spent.
const SIGN_IN_AGAIN = new Set(["invalid_grant", "invalid_refresh_token", "token_expired", "refresh_token_expired", "refresh_token_invalidated", "refresh_token_reused"]);

const TOKENS = z.strictObject({
	access: z.string(),
	refresh: z.string(),
	expiresAt: z.number().describe("When the access token runs out, in milliseconds since 1970"),
	scopes: z.array(z.string()),
	earliestRefreshAt: z.unknown().optional().describe("Kept from the token reply until the live check says what it means"),
});

const AUTH_FILE = z.strictObject({
	schemaVersion: z.literal(SCHEMA_VERSION),
	hostId: z.string(),
	clientId: z.string().optional(),
	idToken: z.string().optional().describe("The last one, which the next sign-in sends as a hint. It outlives the tokens"),
	tokens: TOKENS.optional(),
});

const TOKEN_REPLY = z.object({
	access_token: z.string(),
	refresh_token: z.string().optional(),
	id_token: z.string().optional(),
	expires_in: z.number(),
	scope: z.string().optional(),
	earliest_refresh_at: z.unknown().optional(),
});

const ERROR_REPLY = z.object({ error: z.string() });

type Tokens = z.infer<typeof TOKENS>;
type AuthFile = z.infer<typeof AUTH_FILE>;
export type TokenReply = z.infer<typeof TOKEN_REPLY>;

export type TokenResult =
	| { ok: true; reply: TokenReply }
	| { ok: false; error: string; code?: string };

export type Post = (url: string, init: { method: "POST"; headers: Record<string, string>; body: string }) => Promise<Response>;

export interface TokenIo {
	post: Post;
	now: () => number;
	log: Pick<Logger, "info" | "warn">;
}

// What a sign-in sends to OpenAI from the last one.
export interface SignInHints {
	hostId: string;
	clientId?: string;
	idToken?: string;
}

// A code exchange's reply always has these, or the sign-in failed.
export type SignedInReply = TokenReply & { refresh_token: string; id_token: string };

export interface OpenAITokens {
	signedIn: () => boolean;
	// A token with at least a minute left, refreshed first when needed.
	secret: () => Promise<SecretResult>;
	// After a request with this token got 401. Another request may have
	// refreshed it already.
	refreshAfterRefusal: (rejected: string) => Promise<SecretResult>;
	// Makes and saves the host ID the first time, since every sign-in from
	// here has to send the same one.
	signInHints: () => SignInHints;
	saveSignIn: (clientId: string, reply: SignedInReply) => string;
	// Writes the tokens to the file, or removes them from it, at once.
	setKeep: (keep: boolean) => void;
}

function authFilePath(folder: string): string {
	return path.join(folder, "auth", "openai.json");
}

// Sends a form to the token URL, for a code exchange or a refresh.
export async function requestTokens(form: Record<string, string>, post: Post): Promise<TokenResult> {
	try {
		const response = await post(TOKEN_URL, {
			method: "POST",
			headers: { "Content-Type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams(form).toString(),
		});
		const body: unknown = await response.json().catch(() => undefined);

		if (!response.ok) {
			const code = ERROR_REPLY.safeParse(body).data?.error;

			return { ok: false, error: `OpenAI refused the ChatGPT token request with ${response.status}${code === undefined ? "" : `: ${code}`}`, code };
		}

		return { ok: true, reply: TOKEN_REPLY.parse(body) };
	} catch (error) {
		// fetch and zod throw only errors.
		return { ok: false, error: `Couldn't get a ChatGPT token: ${(error as Error).message}` };
	}
}

// A refresh may leave out the refresh token or the scopes, which then stay as
// they were.
function tokensFrom(reply: TokenReply, previous: Pick<Tokens, "refresh" | "scopes">, now: number): Tokens {
	return {
		access: reply.access_token,
		refresh: reply.refresh_token ?? previous.refresh,
		expiresAt: now + reply.expires_in * 1000,
		scopes: reply.scope?.split(" ") ?? previous.scopes,
		earliestRefreshAt: reply.earliest_refresh_at,
	};
}

// With keep false, the tokens stay in memory, and the user signs in on each
// start. The rest of the file saves either way, since every sign-in sends it.
export function openAITokens(folder: string, io: TokenIo, keep: boolean): OpenAITokens {
	const file = authFilePath(folder);
	let kept = keep;
	let auth: AuthFile | undefined;
	let loaded = false;
	let refreshing: Promise<SecretResult> | undefined;

	// A failed write keeps the tokens in memory for this run.
	function write(next: AuthFile): void {
		try {
			replaceFile(file, JSON.stringify(next, null, "\t"), 0o600);
		} catch (error) {
			io.log.warn("auth_file_unsaved", `Couldn't save ${file}, so the next start may ask to sign in again: ${(error as Error).message}`, { path: file });
		}
	}

	function save(next: AuthFile): void {
		auth = next;
		write(kept ? next : { ...next, tokens: undefined });
	}

	// A missing file means signed out. A file that can't be read is the same,
	// with a warning, and the next sign-in replaces it. Tokens that a kept
	// sign-in left are signed out too when they are no longer kept.
	function load(): AuthFile | undefined {
		if (!loaded) {
			loaded = true;

			if (fs.existsSync(file)) {
				try {
					auth = AUTH_FILE.parse(JSON.parse(fs.readFileSync(file, "utf8")));
				} catch (error) {
					io.log.warn("auth_file_unreadable", `Couldn't read ${file}, so the ChatGPT plan is signed out: ${(error as Error).message}`, { path: file });
				}
			}

			if (!kept && auth?.tokens !== undefined) {
				save({ ...auth, tokens: undefined });
			}
		}

		return auth;
	}

	async function refresh(current: AuthFile, clientId: string, tokens: Tokens): Promise<SecretResult> {
		const result = await requestTokens({ grant_type: "refresh_token", client_id: clientId, refresh_token: tokens.refresh, resource: RESOURCE }, io.post);

		if (!result.ok) {
			if (result.code === "invalid_client") {
				save({ ...current, clientId: undefined, tokens: undefined });
			} else if (result.code !== undefined && SIGN_IN_AGAIN.has(result.code)) {
				save({ ...current, tokens: undefined });
			}

			return { ok: false, error: result.error };
		}

		const next = tokensFrom(result.reply, tokens, io.now());

		save({ ...current, idToken: result.reply.id_token ?? current.idToken, tokens: next });
		io.log.info("chatgpt_token_refreshed", `Refreshed the ChatGPT token, which lasts ${result.reply.expires_in} seconds`, { expiresIn: result.reply.expires_in, earliestRefreshAt: next.earliestRefreshAt });

		return { ok: true, secret: next.access };
	}

	// Starts a refresh, or joins the one already running, so two never run at
	// once.
	function refreshOnce(): Promise<SecretResult> {
		const current = load();

		if (current?.clientId === undefined || current.tokens === undefined) {
			return Promise.resolve({ ok: false, error: NOT_SIGNED_IN });
		}

		refreshing ??= refresh(current, current.clientId, current.tokens).finally(() => {
			refreshing = undefined;
		});

		return refreshing;
	}

	// Waits for a refresh that is running, or passes the token to check.
	function settled(check: (tokens: Tokens) => boolean): Promise<SecretResult> {
		if (refreshing !== undefined) {
			return refreshing;
		}

		const tokens = load()?.tokens;

		return tokens !== undefined && check(tokens) ? Promise.resolve({ ok: true, secret: tokens.access }) : refreshOnce();
	}

	function signInHints(): SignInHints {
		const current = load() ?? { schemaVersion: SCHEMA_VERSION, hostId: `urn:uuid:${crypto.randomUUID()}` };

		if (current !== auth) {
			save(current);
		}

		return { hostId: current.hostId, clientId: current.clientId, idToken: current.idToken };
	}

	function saveSignIn(clientId: string, reply: SignedInReply): string {
		const current = signInHints();
		const tokens = tokensFrom(reply, { refresh: reply.refresh_token, scopes: [] }, io.now());

		save({ schemaVersion: SCHEMA_VERSION, hostId: current.hostId, clientId, idToken: reply.id_token, tokens });

		return tokens.access;
	}

	// Loads first, so tokens on disk are read under the setting they were
	// saved with.
	function setKeep(next: boolean): void {
		const current = load();
		const changed = next !== kept;

		kept = next;

		if (changed && current !== undefined) {
			save(current);
		}
	}

	return {
		signedIn: () => load()?.tokens !== undefined,
		secret: () => settled((tokens) => tokens.expiresAt - io.now() > REFRESH_MARGIN_MS),
		refreshAfterRefusal: (rejected) => settled((tokens) => tokens.access !== rejected),
		signInHints,
		saveSignIn,
		setKeep,
	};
}
