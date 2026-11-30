// Accepts the copyright screen and the 2K legal screen before a test preset,
// so a launch needs no click. docs/findings/lua/front-end.md#terms-screens
// has the game's calls.

import { explainFailure } from "../errors.js";
import type { Logger } from "../log.js";
import { type TunerClient, TunerMissingStateError } from "../tuner/client.js";

// The state exists only while the screen is up.
export const COPYRIGHT_STATE = "IntroScreen";

export const LEGAL_STATE = "My2K";

// A saved accept for this version accepts by itself after the screen's delay,
// so AcceptEULA would fire the accept event twice.
const ACCEPT_COPYRIGHT = `
local version = UI.GetAppVersion()
if version ~= "" and Options.GetUserOption("Interface", "CopyrightAccept") == version then
	print("saved")
	return
end
AcceptEULA()
print("accepted")
`;

// The dialog's data is local to My2K.lua, and OnReturn is the only call that
// returns it. OnReturn also closes the dialog, so a refused accept shows the
// dialog again.
const ACCEPT_LEGAL = `
if ContextPtr:IsHidden() then
	print("hidden")
	return
end
local data = OnReturn()
if data == nil or data.documents == nil then
	print("other")
	return
end
local agree = { AgreeCount = #data.documents }
for i, document in ipairs(data.documents) do
	agree[i] = document.ID
end
if FiraxisLive.My2KLegalResponse(agree) then
	print("accepted")
	return
end
ShowLegalDialog(data)
print("refused")
`;

// What each reply of the Lua above logs. A reply that needs no line, such as
// a hidden panel, isn't listed.
const REPLIES: Record<string, { level: "info" | "warn"; event: string; msg: string }> = {
	"copyright:accepted": { level: "info", event: "terms_accepted", msg: "Accepted the copyright screen" },
	"legal:accepted": { level: "info", event: "terms_accepted", msg: "Accepted the 2K legal screen" },
	"legal:other": { level: "info", event: "my2k_closed", msg: "Closed a 2K dialog that wasn't the legal screen" },
	"legal:refused": { level: "warn", event: "terms_failed", msg: "The game refused the accept on the 2K legal screen, so it waits for a click" },
};

// Runs one screen's accept, and logs what happened. A missing state means the
// screen isn't up, so it isn't a failure.
async function acceptScreen(client: TunerClient, logger: Logger, screen: "copyright" | "legal", state: string, lua: string): Promise<void> {
	let reply: string;

	try {
		reply = (await client.run(state, lua)).lines.join("");
	} catch (error) {
		if (!(error instanceof TunerMissingStateError)) {
			logger.warn("terms_failed", explainFailure(error, `accept on the ${screen} screen`), { screen });
		}

		return;
	}

	const line = REPLIES[`${screen}:${reply}`];

	if (line) {
		logger[line.level](line.event, line.msg, { screen });
	}
}

// The copyright screen comes first, since the main menu loads after it.
export async function acceptTermsScreens(client: TunerClient, logger: Logger): Promise<void> {
	await acceptScreen(client, logger, "copyright", COPYRIGHT_STATE, ACCEPT_COPYRIGHT);
	await acceptScreen(client, logger, "legal", LEGAL_STATE, ACCEPT_LEGAL);
}
