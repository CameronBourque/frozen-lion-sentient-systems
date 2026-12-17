// Model lists: docs/design/core/bridge/model-client.md

import { z } from "zod";
import type { Effort, Provider } from "../config.js";

// efforts from a list take the place of OpenRouter's facts.
export interface ModelInfo {
	id: string;
	name: string;
	efforts?: Effort[];
}

export type ListResult =
	| { ok: true; models: ModelInfo[] }
	| { ok: false; error: string };

export type Fetch = (url: string, init: { headers: Record<string, string> }) => Promise<Response>;

interface Page {
	models: ModelInfo[];
	next?: string;
}

export interface Lister {
	url: string;
	headers: (credential: string) => Record<string, string>;
	parse: (body: unknown, url: string) => Page;
}

export function withParam(url: string, name: string, value: string): string {
	const next = new URL(url);

	next.searchParams.set(name, value);

	return next.toString();
}

// All three providers answer a failure with an error message in this shape.
const ERROR_BODY = z.object({ error: z.object({ message: z.string() }) });

// A reply over HTTP/2 has no status text.
async function describeFailure(provider: Provider, response: Response): Promise<string> {
	let reason: string | undefined;

	try {
		reason = ERROR_BODY.parse(await response.json()).error.message;
	} catch {
		reason = response.statusText === "" ? undefined : response.statusText;
	}

	return `${provider} answered the model list with ${response.status}${reason === undefined ? "" : `: ${reason}`}`;
}

// A failed page fails the whole list, with a reason the picker can show.
export async function listModels(provider: Provider, lister: Lister, credential: string, fetchPage: Fetch = fetch): Promise<ListResult> {
	const models: ModelInfo[] = [];
	let url: string | undefined = lister.url;

	try {
		while (url !== undefined) {
			const response = await fetchPage(url, { headers: lister.headers(credential) });

			if (!response.ok) {
				return { ok: false, error: await describeFailure(provider, response) };
			}

			const page = lister.parse(await response.json(), url);

			models.push(...page.models);
			url = page.next;
		}
	} catch (error) {
		// fetch and zod throw only errors.
		return { ok: false, error: `Couldn't list the ${provider} models: ${(error as Error).message}` };
	}

	return { ok: true, models };
}
