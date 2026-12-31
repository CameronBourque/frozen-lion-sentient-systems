// Stands in for another mod's DLL: docs/rules/testing.md
#include <cstdint>

#include "other-mod.h"

extern "C" uint64_t CreateGameContext() {
	return OTHER_MOD_RESULT;
}
