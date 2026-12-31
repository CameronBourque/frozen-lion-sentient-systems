// The DLL's own log file: docs/design/agents/dll/loading.md#log
#include "log.h"

#include <windows.h>

#include <cwchar>
#include <filesystem>
#include <iterator>
#include <string>

#include "game-files.h"

static std::string Utf8(std::wstring_view text) {
	const int length = static_cast<int>(text.size());
	std::string bytes(WideCharToMultiByte(CP_UTF8, 0, text.data(), length, nullptr, 0, nullptr, nullptr), '\0');

	WideCharToMultiByte(CP_UTF8, 0, text.data(), length, bytes.data(), static_cast<int>(bytes.size()), nullptr, nullptr);

	return bytes;
}

void Log(std::wstring_view message) {
	const std::filesystem::path path = LocalDataPath() / L"Logs" / L"SentientSystemsDll.log";
	const HANDLE file = CreateFileW(path.c_str(), FILE_APPEND_DATA, FILE_SHARE_READ | FILE_SHARE_WRITE, nullptr, OPEN_ALWAYS, 0, nullptr);

	// With no log file, the game still has to play.
	if (file == INVALID_HANDLE_VALUE) return;

	SYSTEMTIME now;
	GetLocalTime(&now);

	wchar_t start[64];

	std::swprintf(
		start, std::size(start), L"%04d-%02d-%02d %02d:%02d:%02d.%03d [%lu] ",
		now.wYear, now.wMonth, now.wDay, now.wHour, now.wMinute, now.wSecond, now.wMilliseconds, GetCurrentProcessId()
	);

	const std::string line = Utf8(start) + Utf8(message) + "\r\n";
	DWORD written = 0;

	WriteFile(file, line.data(), static_cast<DWORD>(line.size()), &written, nullptr);
	CloseHandle(file);
}
