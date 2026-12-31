// Stands in for the game's DLL: docs/rules/testing.md
#include "last-call.h"

extern "C" LastCall g_lastCall{};

extern "C" const LastCall* GetLastCall() {
	return &g_lastCall;
}
