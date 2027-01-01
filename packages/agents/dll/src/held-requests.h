// Requests on hold: docs/findings/dll/ai-requests/keeping.md
#pragma once

#include <windows.h>

#include <vector>

#include "hooks.h"

std::vector<GameFunction> HeldRequestFunctions(HMODULE gameDll);
