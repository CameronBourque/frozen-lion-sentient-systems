// Reads the game's databases: docs/design/agents/dll/loading.md#two-ways-in
#pragma once

#include <filesystem>
#include <string>
#include <vector>

using Rows = std::vector<std::vector<std::u8string>>;

// Each value fills one ? of the query. A failure is logged and gives no rows.
Rows Query(const std::filesystem::path& file, const char* sql, const std::vector<std::u8string>& values = {});
