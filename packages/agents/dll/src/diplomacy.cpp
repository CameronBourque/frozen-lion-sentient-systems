// The diplomacy hooks: docs/design/agents/dll/hooks.md#diplomacy-dll
#include "diplomacy.h"

// docs/findings/actions/diplomacy/denouncements.md has what each one does.
std::vector<GameFunction> DiplomacyFunctions() {
	return {
		{ 0x187ed0, 0xa1, 0x1ed889bff0e2486b },
		{ 0x187d30, 0x182, 0x38ce19e306426880 },
		{ 0x1659f0, 0x9c, 0x919c3f5ecf1845ea },
	};
}
