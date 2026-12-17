// Reads: docs/design/core/bridge-window/control/README.md#reads

import type { z } from "zod";
import { apiKey } from "./api-key.js";
import { keepSignIn } from "./keep-sign-in.js";
import { modelOptions } from "./models.js";
import { savedSetup } from "./saved-setup.js";
import { signInOptions } from "./sign-in-options.js";
import { setupOptions } from "./setup-options.js";

export const READS = [setupOptions, apiKey, keepSignIn, savedSetup, signInOptions, modelOptions] as const;

type Reads = (typeof READS)[number];

type Named<Name> = Extract<Reads, { name: Name }>;

export type ReadName = Reads["name"];

export type ReadInput<Name extends ReadName> = z.infer<Named<Name>["input"]>;

export type ReadReply<Name extends ReadName> = Awaited<ReturnType<Named<Name>["run"]>>;
