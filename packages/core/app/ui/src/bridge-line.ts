// Bridge line: docs/design/core/bridge-window/page/README.md

import type { BridgeLost } from "./link.js";

export function showBridgeLine(line: HTMLElement): (lost: BridgeLost | undefined) => void {
	return (lost) => {
		line.hidden = lost === undefined;
		line.textContent = lost === undefined ? "" : `Lost the bridge: ${lost.reason.replace(/\.$/u, "")}. Connecting again at ${lost.nextTry.toLocaleTimeString()}.`;
	};
}
