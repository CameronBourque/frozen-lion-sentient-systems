// Reads the game's databases: docs/design/agents/dll/loading.md#two-ways-in
#include "sqlite.h"

#include <windows.h>

#include "log.h"

// Values from sqlite3.h, which the repo doesn't hold.
static constexpr int OPEN_READONLY = 1;
static constexpr int OK = 0;
static constexpr int ROW = 100;
static constexpr int DONE = 101;

static constexpr int BUSY_TIMEOUT_MS = 2'000;

struct Sqlite {
	int (*open)(const char8_t*, void**, int, const char*);
	int (*busyTimeout)(void*, int);
	int (*prepare)(void*, const char*, int, void**, const char**);
	int (*bindText)(void*, int, const char8_t*, int, void (*)(void*));
	int (*step)(void*);
	int (*columnCount)(void*);
	const char8_t* (*columnText)(void*, int);
	int (*finalize)(void*);
	int (*close)(void*);
};

template <typename Function>
static bool Find(HMODULE dll, Function& function, const char* name) {
	function = reinterpret_cast<Function>(reinterpret_cast<void*>(GetProcAddress(dll, name)));

	return function != nullptr;
}

static bool LoadSqlite(Sqlite& sqlite) {
	const HMODULE dll = LoadLibraryExW(L"winsqlite3.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);

	return dll
		&& Find(dll, sqlite.open, "sqlite3_open_v2")
		&& Find(dll, sqlite.busyTimeout, "sqlite3_busy_timeout")
		&& Find(dll, sqlite.prepare, "sqlite3_prepare_v2")
		&& Find(dll, sqlite.bindText, "sqlite3_bind_text")
		&& Find(dll, sqlite.step, "sqlite3_step")
		&& Find(dll, sqlite.columnCount, "sqlite3_column_count")
		&& Find(dll, sqlite.columnText, "sqlite3_column_text")
		&& Find(dll, sqlite.finalize, "sqlite3_finalize")
		&& Find(dll, sqlite.close, "sqlite3_close");
}

Rows Query(const std::filesystem::path& file, const char* sql, const std::vector<std::u8string>& values) {
	Sqlite sqlite{};

	if (!LoadSqlite(sqlite)) {
		Log(L"Windows has no SQLite.");

		return {};
	}

	void* database = nullptr;
	void* statement = nullptr;
	Rows rows;
	int status = sqlite.open(file.u8string().c_str(), &database, OPEN_READONLY, nullptr);

	if (status == OK) status = sqlite.busyTimeout(database, BUSY_TIMEOUT_MS);
	if (status == OK) status = sqlite.prepare(database, sql, -1, &statement, nullptr);

	for (int i = 0; status == OK && i < static_cast<int>(values.size()); ++i) {
		status = sqlite.bindText(statement, i + 1, values[i].c_str(), -1, nullptr);
	}

	if (status == OK) {
		while ((status = sqlite.step(statement)) == ROW) {
			std::vector<std::u8string>& row = rows.emplace_back();

			for (int i = 0; i < sqlite.columnCount(statement); ++i) {
				const char8_t* text = sqlite.columnText(statement, i);
				row.emplace_back(text ? text : u8"");
			}
		}
	}

	sqlite.finalize(statement);
	sqlite.close(database);

	if (status == DONE) return rows;

	Log(L"SQLite error " + std::to_wstring(status) + L" in " + file.wstring());

	return {};
}
