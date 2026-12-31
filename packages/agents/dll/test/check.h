// The tests' checks and log file: docs/rules/testing.md
#pragma once

#include <windows.h>

#include <cstdio>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <string>

inline int g_failures = 0;

inline void Check(bool passed, const char* name) {
	std::printf("%s %s\n", passed ? "ok  " : "FAIL", name);

	if (!passed) ++g_failures;
}

// Points the DLL's log at an empty folder of the test's own.
inline std::filesystem::path UseTestLog(const std::filesystem::path& folder) {
	const std::filesystem::path data = folder / "local-data";
	const std::filesystem::path logs = data / "Firaxis Games" / "Sid Meier's Civilization VI" / "Logs";

	std::filesystem::create_directories(logs);
	std::filesystem::remove(logs / "SentientSystemsDll.log");
	SetEnvironmentVariableW(L"LOCALAPPDATA", data.c_str());

	return logs / "SentientSystemsDll.log";
}

inline bool LogHas(const std::filesystem::path& log, const std::string& text) {
	std::ifstream file(log, std::ios::binary);
	const std::string content{ std::istreambuf_iterator<char>(file), {} };

	return content.find(text) != std::string::npos;
}
