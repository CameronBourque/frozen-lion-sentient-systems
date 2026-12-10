// Calls the control API through node:http, which lets a test set the Host
// header, for the tests of the routes and of the whole step.

import { type IncomingHttpHeaders, type OutgoingHttpHeaders, request } from "node:http";

export interface Reply {
	status: number | undefined;
	headers: IncomingHttpHeaders;
	body: string;
}

// Sends a request with the right Host and token, and the given header changes
// and body. A header changed to undefined is left out.
export function callControl(port: number, token: string, method: string, path: string, changes: OutgoingHttpHeaders = {}, body = ""): Promise<Reply> {
	const all = { host: `127.0.0.1:${port}`, authorization: `Bearer ${token}`, ...changes };
	const headers = Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined));

	return new Promise((done) => {
		request({ host: "127.0.0.1", port, method, path, headers }, (response) => {
			let text = "";

			response.on("data", (chunk: Buffer) => text += chunk.toString());
			response.on("end", () => done({ status: response.statusCode, headers: response.headers, body: text }));
		}).end(body);
	});
}
