// The DLL that another mod named: docs/design/agents/dll/loading.md#two-ways-in
#pragma once

#include <windows.h>

// Null when no other mod named one, or it can't load.
HMODULE LoadNextDll();
