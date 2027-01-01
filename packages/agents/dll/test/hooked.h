// What the hook test and its DLL share: docs/rules/testing.md
#pragma once

#include <cstdint>

// The hooks go in after its first call, so that call shows when.
inline constexpr const char* HOOKED_EXPORT = "DllCreateGameContext";
inline constexpr uint64_t HOOK_ADDS = 1'000;
inline constexpr const wchar_t* WRONG_HASH = L"SENTIENT_SYSTEMS_WRONG_HASH";

using Call = uint64_t (*)(uint64_t, uint64_t, uint64_t, uint64_t, uint64_t);
