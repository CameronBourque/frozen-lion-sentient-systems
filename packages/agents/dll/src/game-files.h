// The game's own files: docs/design/agents/dll/loading.md#the-way-in
#pragma once

#include <filesystem>

std::filesystem::path GameDllPath();

// Where the DLL that asks is.
std::filesystem::path OurFolder();

// The game writes its logs and databases there.
std::filesystem::path LocalDataPath();
