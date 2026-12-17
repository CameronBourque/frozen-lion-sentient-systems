// Tests: docs/design/core/bridge-window/control/session.md

import { expect, test, vi } from "vitest";
import { sessionCalls } from "../../src/control/session.js";
import { TunerClient } from "../../src/tuner/client.js";
import { startGame } from "../tuner/fake-game.js";
import { fakeStore } from "./fake-store.js";

test("the session is launching until the front end is attached, and a second ready changes nothing", () => {
	const store = fakeStore({ session: "launching" });
	const calls = sessionCalls({ store, client: new TunerClient() });
	const sessions: string[] = [];

	expect(calls.status().session).toBe("launching");

	calls.onStatus(({ session }) => sessions.push(session));
	calls.ready();
	calls.ready();

	expect(sessions).toEqual(["ready"]);
});

test("a ready while quitting changes nothing", () => {
	const store = fakeStore({ session: "quitting" });

	sessionCalls({ store, client: new TunerClient() }).ready();

	expect(store.get().session).toBe("quitting");
});

test("follows the game link as the game drops the client and it connects again", async () => {
	const { game, client } = await startGame();
	const store = fakeStore({ game: "disconnected" });
	const calls = sessionCalls({ store, client });
	const links: string[] = [];

	expect(calls.status().game).toBe("connected");

	calls.onStatus(({ game: link }) => links.push(link));
	await game.dropClient();
	await vi.waitFor(() => expect(links).toEqual(["disconnected", "connected"]));
});

test("the game link starts disconnected before the game connects", () => {
	const store = fakeStore({ game: "connected" });

	expect(sessionCalls({ store, client: new TunerClient() }).status().game).toBe("disconnected");
});
