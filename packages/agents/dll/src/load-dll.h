// Loads a DLL that may be damaged: docs/design/agents/dll/loading.md#failures
#pragma once

#include <windows.h>

#include <filesystem>

// Null when it can't load, with Windows' reason in the error.
HMODULE LoadQuietly(const std::filesystem::path& path, DWORD& error);
