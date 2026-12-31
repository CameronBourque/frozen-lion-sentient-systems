// The agents' memory, with one owner: docs/design/memory.md#restore

import { once } from "node:events";
import path from "node:path";
import type { CoreEvent, UsedCheckpoint } from "../events.js";
import { explainFailure, type GameClient } from "../game/client.js";
import type { Logger } from "../log.js";
import { type Checkpoints, readCheckpoints } from "./checkpoints.js";
import { type MemoryTie, readTie, writeTie } from "./memory-tie.js";
import { chooseSnapshotFolder, copyMemory, findSnapshot, hasMemory, replaceMemory } from "./snapshots.js";
import { memoryFolder, memoryRoot } from "./store.js";

// A load drops the connection, which is back within seconds.
const RECONNECT_WAIT_MS = 30_000;

// The only way for a turn or a tool to reach an agent's files.
export interface MemorySource {
	// Waits for a restore. action can't wait, so no copy cuts in.
	use: <T>(playerID: number, action: (folder: string) => T) => Promise<T>;
}

// One agent's turns: after a restore, use fails until the next start.
export interface TurnMemory extends MemorySource {
	start: MemorySource["use"];
}

export interface SharedMemory extends MemorySource {
	forTurns: () => TurnMemory;
}

export interface AgentMemory extends SharedMemory {
	// Closes at once, so nothing uses the memory while before runs.
	check: (before?: () => Promise<void>) => Promise<void>;
	// Never rejects.
	onEvent: (event: CoreEvent) => Promise<void>;
}

export function createAgentMemory(client: GameClient, logger: Logger, configFile: string, now = () => new Date()): AgentMemory {
	const root = memoryRoot(configFile);
	const fallback = path.join(root, "checkpoints");
	let tie: MemoryTie | undefined = readTie(root);
	let folder = fallback;
	let restores = 0;
	let checking: Promise<void> | undefined;

	const find = (id: string): string | undefined => findSnapshot([folder, fallback], id);

	const setTie = (next: MemoryTie): void => {
		tie = next;

		try {
			writeTie(root, next);
		} catch (error) {
			logger.warn("memory_tie_failed", `The bridge couldn't note which save the agents' memory is for, so a restart may not keep it: ${(error as Error).message}`);
		}
	};

	const copy = (id: string): boolean => {
		try {
			copyMemory(root, folder, id);
			logger.debug("snapshot", `Copied the agents' memory under checkpoint ID ${id}`, { id });

			return true;
		} catch (error) {
			const reason = (error as Error).message;

			logger.warn("snapshot_failed", `The agents' memory wasn't copied under checkpoint ID ${id}: ${reason}`, { id, reason });

			return false;
		}
	};

	const keepInGame = async (id: string): Promise<void> => {
		try {
			await client.lines("SentientSystems_KeepSnapshot", [id]);
		} catch (error) {
			logger.warn("snapshot_not_kept", explainFailure(error, "note of the last memory snapshot"), { id });
		}
	};

	// Returns the ID of the snapshot that the memory now comes from.
	const restore = ({ loaded, saves, snapshot }: Checkpoints): string | undefined => {
		const source = [...saves.toReversed(), loaded, snapshot].find((id) => id !== undefined && find(id) !== undefined);
		const isKept = tie?.snapshot !== undefined && find(tie.snapshot) !== undefined;
		const aside = !isKept && hasMemory(root) ? `.old-${timeStamp(now())}` : undefined;

		replaceMemory(root, source === undefined ? undefined : find(source), aside);
		restores += 1;

		const moved = aside === undefined ? "" : `. The old memory is in ${root}, in the folders that end in ${aside}`;

		if (source !== undefined && source !== loaded && !saves.includes(source)) {
			logger.warn("memory_older", `The loaded save has no memory snapshot, so the agents have the memory of the last save before it that has one, with checkpoint ID ${source}${moved}`, { id: source });
		} else if (source !== undefined) {
			logger.info("memory_restored", `Restored the agents' memory from the save with checkpoint ID ${source}${moved}`, { id: source });
		} else if (loaded !== undefined || aside !== undefined) {
			logger.warn("memory_empty", `The game has no memory snapshot, so the agents start with empty memory${moved}`);
		}

		return source;
	};

	// Returns the snapshot that the game should name, when it names another.
	const apply = (ids: Checkpoints): string | undefined => {
		const { loaded, saves, next, snapshot } = ids;
		const chosen = chooseSnapshotFolder(ids.folder, fallback);

		({ folder } = chosen);

		if (chosen.warning !== undefined) {
			logger.warn("snapshot_folder", chosen.warning, { folder });
		}

		if (next === undefined) {
			logger.warn("memory_unchecked", "The game has no checkpoint ID, so the agents keep the memory they have, which may be another game's");

			return undefined;
		}

		const own = loaded === undefined ? saves : [loaded, ...saves];
		const held = [...own, next].find((id) => id === tie?.next);
		const source = held === undefined ? restore(ids) : tie?.snapshot;
		const missed = held === undefined ? savesAfter(saves, source) : [...own, next].slice([...own, next].indexOf(held), -1);
		const last = missed.filter(copy).at(-1) ?? source;

		setTie({ next, snapshot: last });

		return last !== undefined && last !== snapshot && own.includes(last) ? last : undefined;
	};

	const check = async (before?: () => Promise<void>): Promise<void> => {
		const earlier = checking;
		let isDone = false;

		const work = (async () => {
			await earlier;
			await before?.();

			const ids = await readCheckpoints(client, logger);

			isDone = ids !== undefined;

			try {
				return ids === undefined ? undefined : apply(ids);
			} catch (error) {
				logger.warn("memory_restore_failed", `The agents' memory wasn't restored, so it may be another game's. The bridge tries again when it reconnects: ${(error as Error).message}`);

				return undefined;
			}
		})();

		const gate = work.then(() => undefined, () => undefined).then(async () => {
			// The next connect checks again, so nothing gets in before it.
			if (!isDone && !client.isConnected) {
				await nextConnect(client);
			}

			if (checking === gate) {
				checking = undefined;
			}
		});

		checking = gate;

		const last = await work;

		if (last !== undefined) {
			await keepInGame(last);
		}
	};

	const whenOpen = async (): Promise<void> => {
		while (checking !== undefined) {
			await checking;
		}
	};

	// With no check under way, it copies before it returns.
	const takeSnapshot = async ({ checkpoint: id, next }: UsedCheckpoint): Promise<void> => {
		if (checking !== undefined) {
			await whenOpen();
		}

		// Another game's, or one that a check has already copied.
		if (tie?.next !== id) {
			return;
		}

		const copied = copy(id);

		setTie({ next, snapshot: copied ? id : tie.snapshot });

		if (copied) {
			await keepInGame(id);
		}
	};

	const use: MemorySource["use"] = async (playerID, action) => {
		if (checking !== undefined) {
			await whenOpen();
		}

		return action(memoryFolder(configFile, playerID));
	};

	const forTurns = (): TurnMemory => {
		let started: number | undefined;

		return {
			start: (playerID, action) => use(playerID, (agentFolder) => {
				started = restores;

				return action(agentFolder);
			}),
			use: (playerID, action) => use(playerID, (agentFolder) => {
				if (started !== restores) {
					throw new Error("Another save was loaded since this turn started");
				}

				return action(agentFolder);
			}),
		};
	};

	const onEvent = async (event: CoreEvent): Promise<void> => {
		if ((event.type === "game_saved" || event.type === "game_over") && event.used !== undefined) {
			await takeSnapshot(event.used);
		} else if (event.type === "game_ready") {
			await check();
		}
	};

	return { use, forTurns, check, onEvent };
}

// Gives up after a while, so a game that closed holds nothing back.
async function nextConnect(client: GameClient): Promise<void> {
	await once(client, "connected", { signal: AbortSignal.timeout(RECONNECT_WAIT_MS) }).catch(() => undefined);
}

// All of them when id is from before the load, or there is none.
function savesAfter(saves: string[], id: string | undefined): string[] {
	return saves.slice(id === undefined ? 0 : saves.indexOf(id) + 1);
}

// toISOString gives colons, which Windows forbids in file names.
function timeStamp(time: Date): string {
	return time.toISOString().replace(/[:.]/g, "-");
}
