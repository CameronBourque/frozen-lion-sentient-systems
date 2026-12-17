// xAI, API key only: docs/design/core/run-modes/providers.md

import { createXai } from "@ai-sdk/xai";
import { z } from "zod";
import type { Cache } from "../client.js";
import type { Lister } from "../list-models.js";
import { apiKeyMode } from "./api-key.js";
import type { ProviderDef } from "./provider.js";

const API_KEY_PAGE = z.object({
	models: z.array(z.object({ id: z.string(), created: z.number() })),
});

// This list leaves out the image and video generators /v1/models has.
const API_KEY_LISTER: Lister = {
	url: "https://api.x.ai/v1/language-models",
	headers: (key) => ({ Authorization: `Bearer ${key}` }),
	parse: (body) => ({
		models: API_KEY_PAGE.parse(body).models
			.sort((a, b) => b.created - a.created)
			.map(({ id }) => ({ id, name: id })),
	}),
};

// Calls with one cache key go to one cache, as with OpenAI.
const xaiCache: Cache = (key) => key === undefined ? {} : { call: { xai: { promptCacheKey: key } } };

export const xai: ProviderDef = {
	name: "xai",
	modes: {
		"api-key": apiKeyMode("xai", (apiKey) => createXai({ apiKey }), API_KEY_LISTER, xaiCache),
	},
};
