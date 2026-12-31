// Tests of the exports, beside a stand-in: docs/rules/testing.md
#include <windows.h>

#include <cstdint>
#include <iterator>

#include "check.h"
#include "last-call.h"

static constexpr const char* EXPORT_NAMES[] = {
#include "export-names.inc"
};
static constexpr int EXPORT_COUNT = static_cast<int>(std::size(EXPORT_NAMES));
static constexpr wchar_t GAME_DLL[] = L"GameCore_XP2_FinalRelease.dll";

using Integers = uint64_t (*)(uint64_t, uint64_t, uint64_t, uint64_t, uint64_t);
using Floats = uint64_t (*)(double, double, double, double, uint64_t);

template <typename Function>
static Function Export(HMODULE dll, const char* name) {
	return reinterpret_cast<Function>(reinterpret_cast<void*>(GetProcAddress(dll, name)));
}

static const LastCall& GetLastCall() {
	return *Export<const LastCall* (*)()>(GetModuleHandleW(GAME_DLL), "GetLastCall")();
}

static void CheckIntegers(HMODULE dll, const char* name) {
	const uint64_t result = Export<Integers>(dll, EXPORT_NAMES[INTEGERS_EXPORT])(0x1111111111111111, 0x2222222222222222, 0x3333333333333333, 0x4444444444444444, 0x5555555555555555);
	const LastCall& call = GetLastCall();

	Check(result == INTEGERS_EXPORT && call.integers[0] == 0x1111111111111111 && call.integers[1] == 0x2222222222222222
		&& call.integers[2] == 0x3333333333333333 && call.integers[3] == 0x4444444444444444 && call.fifth == 0x5555555555555555, name);
}

static void CheckFloats(HMODULE dll, const char* name) {
	const uint64_t result = Export<Floats>(dll, EXPORT_NAMES[FLOATS_EXPORT])(1.5, 2.5, 3.5, 4.5, 5);
	const LastCall& call = GetLastCall();

	Check(result == FLOATS_EXPORT && call.floats[0] == 1.5 && call.floats[1] == 2.5 && call.floats[2] == 3.5 && call.floats[3] == 4.5, name);
}

static int CountWrongExports(HMODULE dll) {
	int wrong = 0;

	for (int i = 0; i < EXPORT_COUNT - 1; ++i) {
		const Integers function = Export<Integers>(dll, EXPORT_NAMES[i]);

		if (!function || function(0, 0, 0, 0, 0) != static_cast<uint64_t>(i)) ++wrong;
	}

	return wrong;
}

int wmain(int, wchar_t** arguments) {
	const std::filesystem::path log = UseTestLog(arguments[2]);
	HMODULE dll = LoadLibraryW(arguments[1]);

	Check(dll != nullptr, "the DLL loads");

	if (!dll) return 1;

	Check(!GetModuleHandleW(GAME_DLL), "the game's DLL waits for the first call");
	CheckIntegers(dll, "the first call keeps its integers and its stack");
	CheckIntegers(dll, "a later call keeps its integers and its stack");
	Check(CountWrongExports(dll) == 0, "each export calls the one with its name");
	Check(Export<Integers>(dll, EXPORT_NAMES[EXPORT_COUNT - 1])(0, 0, 0, 0, 0) == 0, "an export that the game lacks returns 0");
	Check(LogHas(log, "missing: 1,"), "the log counts the missing export");
	Check(LogHas(log, "Hooked nothing, because the game isn't a version that this DLL knows."), "a DLL that isn't the game's gets no hooks");

	FreeLibrary(dll);
	Check(!GetModuleHandleW(GAME_DLL), "the game's DLL unloads with ours");

	dll = LoadLibraryW(arguments[1]);
	Check(dll != nullptr, "the DLL loads again");

	if (!dll) return 1;

	CheckFloats(dll, "the first call keeps its floats");
	CheckFloats(dll, "a later call keeps its floats");
	FreeLibrary(dll);

	return g_failures;
}
