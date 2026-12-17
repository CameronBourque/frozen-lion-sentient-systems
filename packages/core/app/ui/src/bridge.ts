// Finds the bridge's control API through the app, sends the page's requests
// to it with the token, and asks the app to quit. control/control-api.md in
// docs/design/core/bridge-window/ has the address and the API.

// The address in the bridge's READY line, as src-tauri's bridge.rs sends it.
interface Address {
	port: number;
	token: string;
}

// The part of the Tauri API that the page uses. withGlobalTauri puts it on the
// window, so the page bundles no Tauri package.
interface Tauri {
	core: { invoke<T>(command: string): Promise<T> };
	event: { listen<T>(event: string, handler: (event: { payload: T }) => void): Promise<() => void> };
}

declare global {
	interface Window {
		__TAURI__: Tauri;
	}
}

// Sends a request to a path of the control API.
export type BridgeRequest = (path: string, init?: RequestInit) => Promise<Response>;

// Listens for bridge-ready before it asks for the address, so a READY line
// that comes between the two isn't missed. The app exits when the bridge does,
// so a bridge that never gets ready leaves no page to wait.
export async function connect(tauri: Tauri = window.__TAURI__): Promise<BridgeRequest> {
	const ready = Promise.withResolvers<Address>();
	const unlisten = await tauri.event.listen<Address>("bridge-ready", (event) => ready.resolve(event.payload));
	const known = await tauri.core.invoke<Address | null>("bridge_address");

	if (known !== null) {
		ready.resolve(known);
	}

	const { port, token } = await ready.promise;

	unlisten();

	return (path, init = {}) => {
		const headers = new Headers(init.headers);

		headers.set("Authorization", `Bearer ${token}`);

		return fetch(`http://127.0.0.1:${port}${path}`, { ...init, headers });
	};
}

// Asks the app to quit, as the tray's Quit does. The app asks the bridge to
// quit, kills it if it hangs, and exits on its exit, so the quit goes through
// the app and not the control API. Gives the error of an ask the app didn't
// take, or none.
export async function quitApp(tauri: Tauri = window.__TAURI__): Promise<string[]> {
	try {
		await tauri.core.invoke<null>("quit_app");
	} catch (error) {
		return [`Couldn't quit: ${String(error)}`];
	}

	return [];
}

// Why a call didn't act: its errors, and the field each one is about for a
// refused setup. A call that acted has no errors.
export interface Refusal {
	errors: string[];
	problems: Record<string, string>;
}

// Posts a call, with its body as JSON when it has one. A refusal and every
// other answer that isn't 2xx carry their errors. A bridge that can't be
// reached, or an answer with no errors, still gives one, so the page says why
// the call did nothing.
export async function postCall(request: BridgeRequest, path: string, body?: object): Promise<Refusal> {
	const init: RequestInit = body === undefined ? { method: "POST" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
	let response: Response;

	try {
		response = await request(path, init);
	} catch (error) {
		return { errors: [`Can't reach the bridge: ${(error as Error).message}`], problems: {} };
	}

	if (response.ok) {
		return { errors: [], problems: {} };
	}

	const reply = await response.json().catch(() => undefined) as { errors?: unknown; problems?: unknown } | undefined;
	const errors = Array.isArray(reply?.errors) ? reply.errors.map(String) : [`The bridge answered ${response.status} to POST ${path}`];
	const problems = typeof reply?.problems === "object" && reply.problems !== null ? reply.problems as Record<string, string> : {};

	return { errors, problems };
}

// The errors of a call that didn't act, or none.
export const post = async (request: BridgeRequest, path: string, body?: object): Promise<string[]> => (await postCall(request, path, body)).errors;

// What a read gave: its value, or why the page has none.
export type ReadResult<T> = { ok: true; value: T } | { ok: false; error: string };

// Reads a GET route. The page trusts the bridge's shape, since both build
// from one source.
export async function read<T>(request: BridgeRequest, path: string): Promise<ReadResult<T>> {
	try {
		const response = await request(path);

		if (!response.ok) {
			return { ok: false, error: `The bridge answered ${response.status} to GET ${path}` };
		}

		return { ok: true, value: await response.json() as T };
	} catch (error) {
		return { ok: false, error: `Can't reach the bridge: ${(error as Error).message}` };
	}
}
