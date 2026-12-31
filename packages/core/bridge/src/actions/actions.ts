// Actions: docs/design/core/mod/actions/README.md

import { z } from "zod";
import type { GameClient } from "../game/client.js";
import type { LuaValue } from "../game/lua.js";
import type { Logger } from "../log.js";
import { writeCheckpoint } from "../memory/checkpoint.js";

export const ACTION_FAILURE = z.object({
	ok: z.literal(false),
	reason: z.string().describe(
		"Why the action failed. It comes from the game's own check where it gives one, and from the core mod's own message otherwise.",
	),
});

// Watch: docs/design/core/mod/actions/changes.md
const WATCH = z.object({
	token: z.number(),
	event: z.string().optional().describe("The game event that ends the wait. Left out when the bridge waits a fixed time."),
});

export type Watch = z.infer<typeof WATCH>;

// Held requests: docs/design/architecture/held-requests.md
export const HELD = z.literal(true).optional().describe("The request passed its checks and waits for the switch to its agent, so the game hasn't seen it yet. Left out once it is sent.");

export const ACTION_RESULT = z.discriminatedUnion("ok", [
	z.object({
		ok: z.literal(true),
		held: HELD,
		watch: WATCH.optional().describe("The watch that waits for the game to show the effect. Left out by an action with no records to report."),
	}),
	ACTION_FAILURE,
]);

export type ActionFailure = z.infer<typeof ACTION_FAILURE>;

export type ActionResult = z.infer<typeof ACTION_RESULT>;

// A failure to reach the game comes back as a failed result.
export async function sendAction<Result extends ActionResult = ActionResult>(
	client: GameClient,
	name: string,
	args: LuaValue[],
	schema: z.ZodType<Result> = ACTION_RESULT as unknown as z.ZodType<Result>,
): Promise<Result | ActionFailure> {
	const result = await client.call(name, args, schema, "action result");

	return result.ok ? result.value : { ok: false, reason: result.error };
}

type ActionInput = z.ZodObject;

interface Declared<Input extends ActionInput> {
	tool: string;
	description: string;
	input: Input;
	// The runners stop after it, and a checkpoint comes before it.
	endsTurn?: true;
	order?(input: z.infer<Input>): string;
	refuse?(input: z.infer<Input>): string | undefined;
}

interface CallSpec<Input extends ActionInput, Result extends ActionResult> extends Declared<Input> {
	lua: string;
	args?(input: z.infer<Input>): LuaValue[];
	result?: z.ZodType<Result>;
}

interface RunSpec<Input extends ActionInput, Result extends ActionResult> extends Declared<Input> {
	calls: string[];
	run(client: GameClient, playerID: number, input: z.infer<Input>): Promise<Result | ActionFailure>;
}

export interface OrderRow<Fields extends ActionInput> {
	description: string;
	lua: string;
	args(input: z.infer<Fields>, name: string): LuaValue[];
	refuse?(input: z.infer<Fields>): string | undefined;
}

interface OrdersSpec<Input extends ActionInput> extends Declared<Input> {
	key: string;
	rows: Record<string, OrderRow<Input>>;
	defaultRow?: string;
}

export type ActionSpec<Input extends ActionInput = ActionInput, Result extends ActionResult = ActionResult> = CallSpec<Input, Result> | RunSpec<Input, Result> | OrdersSpec<Input>;

export const action = <Input extends ActionInput, Result extends ActionResult = ActionResult>(spec: ActionSpec<Input, Result>): ActionSpec<Input, Result> => spec;

interface Orders<Fields extends ActionInput, Name extends string> {
	tool: string;
	intro: string;
	key: string;
	fields: Fields;
	rows: Record<Name, OrderRow<Fields>>;
	defaultRow?: NoInfer<Name>;
	refuse?(input: z.infer<Fields>): string | undefined;
}

function describeRows(intro: string, rows: Record<string, OrderRow<ActionInput>>, defaultRow?: string): string {
	const list = Object.entries(rows).map(([name, row]) => `- ${name}${name === defaultRow ? ", the default" : ""}: ${row.description}`);

	return `${intro}\n\n${list.join("\n")}`;
}

function rowName(spec: OrdersSpec<ActionInput>, input: Record<string, unknown>): string {
	return String(input[spec.key] ?? spec.defaultRow);
}

// The key comes first, so a model picks the order before its fields.
export function orders<Fields extends ActionInput, const Name extends string>({ tool, intro, key, fields, rows, defaultRow, refuse }: Orders<Fields, Name>): ActionSpec {
	const names = z.enum(Object.keys(rows) as [Name, ...Name[]]);
	const spec: OrdersSpec<ActionInput> = {
		tool,
		description: describeRows(intro, rows, defaultRow),
		input: z.object({ [key]: defaultRow === undefined ? names : names.optional(), ...fields.shape }),
		key,
		rows,
		order: (input) => rowName(spec, input),
		...(defaultRow === undefined ? {} : { defaultRow }),
		...(refuse === undefined ? {} : { refuse }),
	};

	return spec;
}

const refused = (reason: string): Promise<ActionFailure> => Promise.resolve({ ok: false, reason });

function runRow(client: GameClient, spec: OrdersSpec<ActionInput>, playerID: number, input: Record<string, unknown>): Promise<ActionResult | ActionFailure> {
	const name = rowName(spec, input);
	const row = spec.rows[name];

	if (row === undefined) {
		return refused(`${spec.tool} has no ${spec.key} ${name}.`);
	}

	const refusal = row.refuse?.(input);

	if (refusal !== undefined) {
		return refused(refusal);
	}

	return sendAction(client, row.lua, [playerID, ...row.args(input, name)]);
}

export interface ActionContext {
	client: GameClient;
	logger: Logger;
}

export async function runAction<Input extends ActionInput, Result extends ActionResult>(
	{ client, logger }: ActionContext,
	spec: ActionSpec<Input, Result>,
	playerID: number,
	input: z.infer<Input>,
): Promise<Result | ActionFailure> {
	const refusal = spec.refuse?.(input);

	if (refusal !== undefined) {
		return refused(refusal);
	}

	// An autosave can follow the end turn at once.
	if (spec.endsTurn) {
		await writeCheckpoint(client, logger, playerID);
	}

	if ("run" in spec) {
		return spec.run(client, playerID, input);
	}

	if ("rows" in spec) {
		return runRow(client, spec as OrdersSpec<ActionInput>, playerID, input) as Promise<Result | ActionFailure>;
	}

	return sendAction(client, spec.lua, [playerID, ...spec.args?.(input) ?? []], spec.result);
}

export function refuseHalfTile({ x, y }: { x?: number; y?: number }): string | undefined {
	return (x === undefined) === (y === undefined) ? undefined : "Give both x and y, or neither.";
}
