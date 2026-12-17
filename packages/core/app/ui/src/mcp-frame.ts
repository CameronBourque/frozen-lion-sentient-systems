// The sidebar's MCP connection help frame: the MCP server's state, and the text
// to paste into a client, by file type and shape, with Copy.
// docs/design/core/bridge-window/page/frames.md has the design.

import { chosenIn, firstMcpChoice, mcpStateNote } from "../../../bridge/src/control/mcp-choice.js";
import type { RunStatus } from "../../../bridge/src/control/runs.js";
import type { McpConfiguration } from "../../../bridge/src/mcp/configuration.js";
import type { SidebarFrame } from "./sidebar.js";

type Copy = (text: string) => Promise<void>;

function element<K extends keyof HTMLElementTagNameMap>(document: Document, tag: K, className: string, text = ""): HTMLElementTagNameMap[K] {
	const made = document.createElement(tag);

	made.className = className;
	made.textContent = text;

	return made;
}

// Starts on JSON, the first file type, and keeps the choices while the frame
// lasts. It draws the configuration again only when the configurations or a
// choice change, so a status event never takes a tab from under the focus.
export function mcpFrame(document: Document, copy: Copy = (text) => navigator.clipboard.writeText(text)): SidebarFrame {
	const note = element(document, "p", "frame-note", mcpStateNote({ state: "off" }));
	const view = element(document, "div", "mcp-configuration");
	const choice = firstMcpChoice();
	let configurations: McpConfiguration[] = [];
	let drawn = "";

	const draw = (): void => {
		const { configuration, shape } = chosenIn(configurations, choice);
		const tabs = element(document, "div", "tabs");
		const clients = element(document, "p", "frame-note", `Read by ${shape.clients.join(", ")}`);
		const text = element(document, "pre", "mcp-text", shape.text);
		const copyButton = element(document, "button", "", "Copy");
		const copied = element(document, "p", "copied");

		tabs.setAttribute("role", "tablist");
		tabs.setAttribute("aria-label", "File type");
		tabs.append(...configurations.map(({ fileType, label }) => {
			const tab = element(document, "button", "tab", label);

			tab.type = "button";
			tab.setAttribute("role", "tab");
			tab.setAttribute("aria-selected", String(fileType === configuration.fileType));
			tab.addEventListener("click", () => {
				choice.fileType = fileType;
				draw();
				view.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
			});

			return tab;
		}));
		copyButton.type = "button";
		copied.setAttribute("role", "status");
		copyButton.addEventListener("click", () => void copy(shape.text).then(
			() => { copied.textContent = "Copied"; },
			() => { copied.textContent = "Couldn't copy. Select the text and copy it."; },
		));
		view.replaceChildren(tabs, ...shapeList(configuration), clients, text, copyButton, copied);
	};

	// A list of the file type's shapes, when it has more than one.
	const shapeList = (configuration: McpConfiguration): HTMLElement[] => {
		if (configuration.shapes.length < 2) {
			return [];
		}

		const label = element(document, "label", "mcp-shape", "Shape");
		const select = document.createElement("select");
		const { shape } = chosenIn(configurations, choice);

		select.append(...configuration.shapes.map((each) => element(document, "option", "", each.shape)));
		select.value = shape.shape;
		select.addEventListener("change", () => {
			choice.shapes.set(configuration.fileType, select.value);
			draw();
			view.querySelector("select")?.focus();
		});
		label.append(select);

		return [label];
	};

	return {
		title: "MCP connection help",
		body: [note, view],
		setStatus: ({ mcpServer }: RunStatus) => {
			note.textContent = mcpStateNote(mcpServer);
			note.hidden = mcpServer.state === "serving";
			view.hidden = mcpServer.state !== "serving";
			configurations = mcpServer.state === "serving" ? mcpServer.configurations : [];

			const next = JSON.stringify(configurations);

			if (configurations.length > 0 && next !== drawn) {
				drawn = next;
				draw();
			}
		},
	};
}
