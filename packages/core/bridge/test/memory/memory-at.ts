// Test helper: agents' memory in the folders a test gives, with no snapshots.

import type { MemorySource } from "../../src/memory/agent-memory.js";

export function memoryAt(folderOf: (playerID: number) => string): MemorySource {
	return {
		use: (playerID, action) => new Promise((resolve) => {
			resolve(action(folderOf(playerID)));
		}),
	};
}
