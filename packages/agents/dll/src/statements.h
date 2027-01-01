// What players say to each other: docs/findings/dll/ai-requests/hook.md
#pragma once

#include <windows.h>

#include <cstdint>
#include <vector>

#include "hooks.h"

// The start of the game's own statement.
struct Statement {
	void (**functions)(Statement*, int);
	std::uint32_t type;
	std::uint32_t unknown[2];
	int from;
	int to;
};

// Works once StatementFunctions has the game's DLL.
bool IsHuman(int playerID);

std::vector<GameFunction> StatementFunctions(HMODULE gameDll);
