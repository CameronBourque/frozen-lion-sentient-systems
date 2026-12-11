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
