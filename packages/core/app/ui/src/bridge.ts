// Finds the bridge's control API through the app, and sends the page's requests
// to it with the token. docs/design/core/bridge-window/control/control-api.md
// has the address and the API.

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

// Posts a call, with its body as JSON when it has one, and returns the errors
// of a call that didn't act, or none. A refusal and every other answer that
// isn't 2xx carry their errors. A bridge that can't be reached, or an answer
// with no errors, still gives one, so the page says why the call did nothing.
export async function post(request: BridgeRequest, path: string, body?: object): Promise<string[]> {
	const init: RequestInit = body === undefined ? { method: "POST" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
	let response: Response;

	try {
		response = await request(path, init);
	} catch (error) {
		return [`Can't reach the bridge: ${(error as Error).message}`];
	}

	if (response.ok) {
		return [];
	}

	const reply = await response.json().catch(() => undefined) as { errors?: unknown } | undefined;

	return Array.isArray(reply?.errors) ? reply.errors.map(String) : [`The bridge answered ${response.status} to POST ${path}`];
}
