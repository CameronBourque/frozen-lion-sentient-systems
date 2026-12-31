// Tests of another mod's DLL behind ours: docs/rules/testing.md
#include <windows.h>

#include <algorithm>
#include <cstdint>
#include <fstream>
#include <iterator>
#include <string>
#include <string_view>

#include "check.h"
#include "other-mod.h"

using Call = uint64_t (*)(uint64_t, uint64_t, uint64_t, uint64_t, uint64_t);
using Open = int (*)(const char8_t*, void**);
using Execute = int (*)(void*, const char8_t*, void*, void*, void*);
using Close = int (*)(void*);

static constexpr const char* EXPORT_NAMES[] = {
#include "export-names.inc"
};
// test/other-mod.def forwards the first and lacks the second.
static constexpr int FORWARDED_INDEX = 3;
static constexpr int LACKED_INDEX = 5;
static constexpr std::string_view OWN_EXPORT = "DllCreateGameContext";
static constexpr int OWN_INDEX = static_cast<int>(std::ranges::find(EXPORT_NAMES, OWN_EXPORT) - EXPORT_NAMES);
static constexpr const wchar_t* OTHER_DLL = L"GameCore_Other_FinalRelease.dll";

static std::u8string ReadText(const std::filesystem::path& path) {
	std::ifstream file(path, std::ios::binary);
	const std::string text{ std::istreambuf_iterator<char>(file), {} };

	return { text.begin(), text.end() };
}

static bool WriteDatabase(const std::filesystem::path& file, const std::u8string& sql) {
	const HMODULE sqlite = LoadLibraryExW(L"winsqlite3.dll", nullptr, LOAD_LIBRARY_SEARCH_SYSTEM32);
	const auto find = [sqlite](const char* name) { return reinterpret_cast<void*>(GetProcAddress(sqlite, name)); };
	void* database = nullptr;

	std::filesystem::create_directories(file.parent_path());
	std::filesystem::remove(file);

	const bool written = reinterpret_cast<Open>(find("sqlite3_open"))(file.u8string().c_str(), &database) == 0
		&& reinterpret_cast<Execute>(find("sqlite3_exec"))(database, sql.c_str(), nullptr, nullptr, nullptr) == 0;

	reinterpret_cast<Close>(find("sqlite3_close"))(database);

	return written;
}

struct Game {
	std::filesystem::path dll;
	std::filesystem::path folder;
	std::u8string sql;
	std::filesystem::path log = {};

	// The row as the mod's own SQL leaves it, after another mod's.
	void Prepare(const std::u8string& prefix, const std::u8string& mods) {
		log = UseTestLog(folder);
		const std::filesystem::path data = log.parent_path().parent_path();

		Check(WriteDatabase(data / "Cache" / "DebugConfiguration.sqlite",
			u8"CREATE TABLE GameCores (GameCore TEXT PRIMARY KEY, PackageId TEXT, DllPrefix TEXT);"
			u8"INSERT INTO GameCores VALUES ('Expansion2', 'other-mod', '" + prefix + u8"');" + sql), "the configuration database is written");
		Check(WriteDatabase(data / "Mods.sqlite",
			u8"CREATE TABLE Mods (ScannedFileRowId INTEGER, ModId TEXT);"
			u8"CREATE TABLE ScannedFiles (ScannedFileRowId INTEGER, Path TEXT);" + mods), "the mods database is written");
	}

	// The answer of the export that the other mod's DLL has too.
	uint64_t Play(const char* title) const {
		std::printf("%s:\n", title);

		const HMODULE ours = LoadLibraryW(dll.c_str());
		const auto call = [ours](const char* name) {
			return reinterpret_cast<Call>(reinterpret_cast<void*>(GetProcAddress(ours, name)))(0, 0, 0, 0, 0);
		};
		const uint64_t result = call(EXPORT_NAMES[OWN_INDEX]);

		Check(call(EXPORT_NAMES[FORWARDED_INDEX]) == FORWARDED_INDEX, "an export that the other DLL forwards reaches the game's");
		Check(call(EXPORT_NAMES[LACKED_INDEX]) == LACKED_INDEX, "an export that the other DLL lacks reaches the game's");
		FreeLibrary(ours);
		Check(!GetModuleHandleW(OTHER_DLL) && !GetModuleHandleW(L"GameCore_XP2_FinalRelease.dll"), "both DLLs unload with ours");

		return result;
	}
};

static std::u8string Mod(int row, const std::u8string& id, const std::filesystem::path& folder) {
	const std::string number = std::to_string(row);
	const std::u8string key{ number.begin(), number.end() };

	return u8"INSERT INTO Mods VALUES (" + key + u8", '" + id + u8"');"
		u8"INSERT INTO ScannedFiles VALUES (" + key + u8", '" + (folder / "Other.modinfo").generic_u8string() + u8"');";
}

int wmain(int, wchar_t** arguments) {
	// Node turns off the error boxes that would stop a game.
	SetErrorMode(0);

	const std::filesystem::path folder = std::filesystem::path(arguments[2]) / "next-dll";
	const std::filesystem::path mod = folder / L"m\u00f6ds" / "other";
	const std::filesystem::path empty = folder / "mods" / "empty";
	const std::filesystem::path broken = folder / "mods" / "broken";

	for (const std::filesystem::path& each : { mod, broken }) std::filesystem::create_directories(each / "Binaries" / "Win64");

	std::filesystem::copy_file(arguments[3], mod / "Binaries" / "Win64" / OTHER_DLL, std::filesystem::copy_options::overwrite_existing);
	std::ofstream(broken / "Binaries" / "Win64" / OTHER_DLL) << "not a DLL";

	Game game{ arguments[1], folder, ReadText(arguments[4]) };

	game.Prepare(u8"GameCore_Other", Mod(1, u8"another", empty) + Mod(2, u8"OTHER-MOD", mod));
	Check(game.Play("another mod's DLL") == OTHER_MOD_RESULT, "the other DLL answers its own export");
	Check(LogHas(game.log, "Loaded another mod's DLL: "), "the log names the other DLL");
	Check(LogHas(game.log, "from another mod's DLL: 1."), "the log counts its exports");
	Check(game.Play("the next game") == OTHER_MOD_RESULT, "the other DLL loads again");

	game.Prepare(u8"GameCore_Other", Mod(1, u8"other-mod", empty) + Mod(2, u8"other-mod", broken) + Mod(3, u8"other-mod", mod));
	Check(game.Play("three copies of the mod") == OTHER_MOD_RESULT, "a copy with a working DLL is used");
	Check(LogHas(game.log, "Another mod's DLL didn't load, error "), "the log says which copy failed");

	game.Prepare(u8"GameCore_XP2", Mod(1, u8"other-mod", mod));
	Check(game.Play("the game's own row") == OWN_INDEX, "the game's own row loads no other DLL");
	Check(!LogHas(game.log, "Loaded another mod's DLL: "), "the log names no other DLL");

	game.Prepare(u8"GameCore_Other", Mod(1, u8"other-mod", empty));
	Check(game.Play("a missing DLL") == OWN_INDEX, "the game plays without a missing DLL");
	Check(LogHas(game.log, "Playing without another mod's DLL: GameCore_Other_FinalRelease.dll"), "the log names the missing DLL");

	game.log = UseTestLog(folder);
	std::filesystem::remove_all(game.log.parent_path().parent_path() / "Cache");
	Check(game.Play("no database") == OWN_INDEX, "the game plays with no database");
	Check(LogHas(game.log, "SQLite error "), "the log says that the database is missing");

	return g_failures;
}
