// What the stand-in got in its last call: docs/rules/testing.md
#pragma once

#include <cstdint>

struct LastCall {
	uint64_t integers[4];
	double floats[4];
	uint64_t fifth;
};

inline constexpr int INTEGERS_EXPORT = 3;
inline constexpr int FLOATS_EXPORT = 5;
