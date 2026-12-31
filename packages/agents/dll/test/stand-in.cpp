// Stands in for the game's DLL, one function an export: docs/rules/testing.md
#include <type_traits>

#include "last-call.h"

template <int number>
using Argument = std::conditional_t<number == FLOATS_EXPORT, double, uint64_t>;

static LastCall g_lastCall{};

extern "C" const LastCall* GetLastCall() {
	return &g_lastCall;
}

static void Record(uint64_t a, uint64_t b, uint64_t c, uint64_t d, uint64_t fifth) {
	g_lastCall = { { a, b, c, d }, {}, fifth };
}

static void Record(double a, double b, double c, double d, uint64_t fifth) {
	g_lastCall = { {}, { a, b, c, d }, fifth };
}

#define STAND_IN(number) \
	extern "C" uint64_t stand_in_##number(Argument<number> a, Argument<number> b, Argument<number> c, Argument<number> d, uint64_t fifth) { \
		Record(a, b, c, d, fifth); \
		return number; \
	}
#include "stand-ins.inc"
