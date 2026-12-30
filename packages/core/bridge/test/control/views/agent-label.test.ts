// Tests: docs/design/core/bridge-window/control/views.md#agent-label

import { expect, test } from "vitest";
import { agentLabel } from "../../../src/control/views/agent-label.js";

test("an agent goes by its name, or by its player ID with none", () => {
	expect(agentLabel({ player: 2, playerName: "Dido" })).toBe("Dido");
	expect(agentLabel({ player: 2 })).toBe("Player 2");
});
