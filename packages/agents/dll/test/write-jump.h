// Puts a test's function at a place in memory: docs/rules/testing.md
#pragma once

#include <cstring>

// mov rax, target; jmp rax
inline void WriteJump(char* place, void* target) {
	std::memcpy(place, "\x48\xb8", 2);
	std::memcpy(place + 2, &target, sizeof(target));
	std::memcpy(place + 10, "\xff\xe0", 2);
}

// sub rsp, 28h; call the jump; add rsp, 28h; ret
inline void WriteCaller(char* after, const char* jump) {
	const int distance = static_cast<int>(jump - after);

	std::memcpy(after - 9, "\x48\x83\xec\x28\xe8", 5);
	std::memcpy(after - 4, &distance, sizeof(distance));
	std::memcpy(after, "\x48\x83\xc4\x28\xc3", 5);
}
