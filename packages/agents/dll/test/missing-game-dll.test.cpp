// Test of a game folder with no game DLL: docs/rules/testing.md
#include <windows.h>

#include "check.h"

int wmain(int, wchar_t** arguments) {
	const std::filesystem::path log = UseTestLog(arguments[2]);

	Check(!LoadLibraryW(arguments[1]), "the DLL refuses to load");
	Check(LogHas(log, "The game's DLL isn't there: "), "the log says what is missing");

	return g_failures;
}
