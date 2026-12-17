// Captured replies: docs/findings/tuner/protocol.md#message-examples

// The three strings the game sends back for APP:.
export const appReply = [
	"Civ6",
	"Sid Meier's Civilization 6",
	"E:\\SteamLibrary\\steamapps\\common\\Sid Meier's Civilization VI\\Base\\Binaries\\Debug",
];

// The findings list SaveGameMenu twice with no indexes, so these are made up.
export const states = [
	{ index: 0, name: "Main State" },
	{ index: 1, name: "DebugHotloadCache" },
	{ index: 40, name: "SaveGameMenu" },
	{ index: 41, name: "SaveGameMenu" },
	{ index: 119, name: "InGame" },
	{ index: 123, name: "InvitePopup" },
];

// The only frame the game sent for error("boom") in InGame.
export const errorReply = "ERR:Runtime Error: [string \"_cmdr = {error(\"boom\")}\"]:1: boom\n"
	+ "stack traceback:\n"
	+ "\t[C]: in function 'error'\n"
	+ "\t[string \"_cmdr = {error(\"boom\")}\"]:1: in function '(main chunk)'\r\n"
	+ "Lua callstack:\r\n";
