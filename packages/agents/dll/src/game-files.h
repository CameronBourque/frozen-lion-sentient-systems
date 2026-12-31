// The game's own files: docs/design/agents/dll/loading.md#two-ways-in
#pragma once

#include <filesystem>

std::filesystem::path GameDllPath();

// The game writes its logs and databases there.
std::filesystem::path LocalDataPath();
