// Checks the game's code, then hooks it: docs/design/agents/dll.md#hooks
#pragma once

#include <windows.h>

#include <cstdint>
#include <vector>

struct GameFunction {
	std::uint32_t offset;
	std::uint32_t size;
	std::uint64_t hash;
	// With none, the hooks only need the function to be the one we know.
	void* replacement = nullptr;
	void** original = nullptr;
};

std::uint64_t HashCode(const std::vector<char>& code);

// Hooks all of them, or none and logs why.
bool AddHooks(HMODULE gameDll, const std::vector<GameFunction>& functions);
void RemoveHooks();
