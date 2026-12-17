// Every provider: docs/design/core/run-modes/providers.md

import type { Logger } from "../../log.js";
import { anthropic } from "./anthropic.js";
import { google } from "./google.js";
import { openai } from "./openai.js";
import type { ProviderDef } from "./provider.js";
import { xai } from "./xai.js";

// The config file's folder, where a kept plan sign-in's tokens go.
export function providers(folder: string, log: Pick<Logger, "info" | "warn">, keepPlanSignIn: boolean): ProviderDef[] {
	return [anthropic(), openai(folder, log, keepPlanSignIn), google, xai];
}
