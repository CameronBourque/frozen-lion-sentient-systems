// Every provider the bridge can use. Adding one is a new file and an entry
// here. docs/design/core/run-modes/providers.md has the design.

import type { Logger } from "../../log.js";
import { anthropic } from "./anthropic.js";
import { google } from "./google.js";
import { openai } from "./openai.js";
import type { ProviderDef } from "./provider.js";
import { xai } from "./xai.js";

// The folder is the config file's, where a plan's tokens are saved when the
// config file keeps the plan's sign-in.
export function providers(folder: string, log: Pick<Logger, "info" | "warn">, keepPlanSignIn: boolean): ProviderDef[] {
	return [anthropic(), openai(folder, log, keepPlanSignIn), google, xai];
}
