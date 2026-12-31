// Test helper: agents' memory in the folders a test gives, with no restore.

import type { MemorySource, SharedMemory } from "../../src/memory/agent-memory.js";

export function memoryAt(folderOf: (playerID: number) => string): SharedMemory {
	const use: MemorySource["use"] = (playerID, action) => new Promise((resolve) => {
		resolve(action(folderOf(playerID)));
	});

	return { use, forTurns: () => ({ start: use, use }) };
}
