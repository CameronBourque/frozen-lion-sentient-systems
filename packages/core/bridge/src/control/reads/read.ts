// Reads: docs/design/core/bridge-window/control/README.md#reads

import type { z } from "zod";
import type { ControlParts } from "../control.js";

export interface Read<Name extends string = string, Input extends z.ZodType = z.ZodType, Reply = unknown> {
	name: Name;
	input: Input;
	run: (parts: ControlParts, input: z.infer<Input>) => Reply;
}

export const read = <const Name extends string, Input extends z.ZodType, Reply>(declared: Read<Name, Input, Reply>): Read<Name, Input, Reply> => declared;
