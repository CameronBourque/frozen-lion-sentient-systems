// npm run tool-reference, with no game: docs/design/core/bridge/toolchain.md

import { mkdir, writeFile } from "node:fs/promises";
import type { GameClient } from "../src/game/client.js";
import { Logger } from "../src/log.js";
import { connectClient } from "../src/mcp/in-process.js";
import { formatToolReference, type ToolListing } from "../src/mcp/reference.js";
import { createServer } from "../src/mcp/server.js";

const OUTPUT = new URL("../../../../docs/reference/tools.md", import.meta.url);

const client = await connectClient(createServer({
	client: {} as GameClient,
	player: () => Promise.resolve({ ok: false, error: "The tool reference reads no game." }),
	memory: { use: () => Promise.reject(new Error("The tool reference reads no memory.")) },
	logger: new Logger("error"),
}));

const { tools } = await client.listTools();

await mkdir(new URL(".", OUTPUT), { recursive: true });
// Our zod schemas made these, so they hold only what FieldSchema names.
await writeFile(OUTPUT, formatToolReference(tools as ToolListing[]));
// Closes the server's side too.
await client.close();
console.log(`Wrote ${tools.length} tools to docs/reference/tools.md.`);
