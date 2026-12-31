// The local game hooks: docs/design/agents/dll/hooks.md#local-game-dll
#include "local-game.h"

// docs/findings/dll/ai-requests/hook.md has what each one does.
std::vector<GameFunction> LocalGameFunctions() {
	return {
		// Whether the game mode is anything but single player.
		{ 0x1657e0, 0x54, 0xa5a0bdcb4785b2f3 },
		// These four ask it: a statement, and the ends of three turns.
		{ 0x187020, 0x323, 0xea985e21ff48d1ea },
		{ 0x49bb0, 0x19b, 0x877addf557c6ed21 },
		{ 0x5c4a0, 0x570, 0x3a81e4a5d1ae36bd },
		{ 0x4afd0, 0x8bb, 0x712232421f4e4abd },
		// Whether a player has an open session, and the list of players.
		{ 0x186070, 0x70, 0x88fe30f71d686dbd },
		{ 0x305dc0, 0x8, 0x2a16fae69470251c },
	};
}
