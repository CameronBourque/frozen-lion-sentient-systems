# The mod's DLLs and their tests: docs/design/agents/dll/README.md
cmake_minimum_required(VERSION 3.28)

# Each game loads what the build wrote last, so there is only one kind.
set(CMAKE_CONFIGURATION_TYPES Release)
set(CMAKE_BUILD_TYPE Release)

# macOS and Linux build the same Windows DLL: docs/rules/code/cpp.md
if(NOT CMAKE_HOST_WIN32 AND NOT CMAKE_TOOLCHAIN_FILE)
	set(CMAKE_TOOLCHAIN_FILE "${CMAKE_CURRENT_SOURCE_DIR}/mingw.cmake")
endif()

project(SentientSystemsDll LANGUAGES C CXX)

if(NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
	message(FATAL_ERROR "The game is 64-bit, so its DLL has to be too.")
endif()

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_CXX_SCAN_FOR_MODULES OFF)
# The C++ runtime goes in the DLL: docs/design/agents/dll/build.md
set(CMAKE_MSVC_RUNTIME_LIBRARY MultiThreaded)

if(MSVC)
	enable_language(ASM_MASM)
	set(stubs src/stubs.asm)
	add_compile_options("$<$<COMPILE_LANGUAGE:CXX>:/W4;/WX;/utf-8;/permissive->")
	add_link_options(/WX)
else()
	enable_language(ASM)
	set(stubs src/stubs.S)
	add_compile_definitions(UNICODE _UNICODE)
	add_compile_options("$<$<COMPILE_LANGUAGE:CXX>:-Wall;-Wextra;-Werror>")
	add_link_options(-static -municode -s)
	set(CMAKE_SHARED_LIBRARY_PREFIX "")
endif()

set(generated "${CMAKE_BINARY_DIR}/generated")
set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS exports.txt)
file(STRINGS exports.txt exports)
list(LENGTH exports export_count)
math(EXPR last_export "${export_count} - 1")
set(index 0)

foreach(line IN LISTS exports)
	if(NOT line MATCHES "^([0-9]+) ([^ ]+)$")
		message(FATAL_ERROR "exports.txt has a line that isn't an ordinal and a name: ${line}")
	endif()

	set(ordinal "${CMAKE_MATCH_1}")
	set(name "${CMAKE_MATCH_2}")
	string(APPEND names "\t\"${name}\",\n")
	string(APPEND stub_exports "\t${name}=stub_${index} @${ordinal}\n")

	# The stand-in lacks the last export, for the test of a missing one.
	if(NOT index EQUAL last_export)
		string(APPEND stand_in_exports "\t${name}=stand_in_${index} @${ordinal}\n")
		string(APPEND stand_ins "STAND_IN(${index})\n")
	endif()

	math(EXPR index "${index} + 1")
endforeach()

file(GENERATE OUTPUT "${generated}/export-names.inc" CONTENT "${names}")
file(GENERATE OUTPUT "${generated}/stand-ins.inc" CONTENT "${stand_ins}")
file(GENERATE OUTPUT "${generated}/stubs.def" CONTENT "EXPORTS\n${stub_exports}")
file(GENERATE OUTPUT "${generated}/stand-in.def" CONTENT "EXPORTS\n${stand_in_exports}\tGetLastCall\n")
set_source_files_properties("${generated}/stubs.def" "${generated}/stand-in.def" PROPERTIES GENERATED TRUE)

# Another project's code, with its own warnings: docs/rules/code/cpp.md
add_library(minhook STATIC
	minhook/src/buffer.c
	minhook/src/hde/hde64.c
	minhook/src/hook.c
	minhook/src/trampoline.c
)
target_include_directories(minhook SYSTEM PUBLIC minhook/include)

# A DLL that the game can load in place of its own, with the hooks it adds.
function(add_game_dll name hooks)
	add_library(${name} SHARED
		${hooks}
		src/game-files.cpp
		src/hooks.cpp
		src/load-dll.cpp
		src/local-game-dll.cpp
		src/log.cpp
		src/next-dll.cpp
		src/pass-through.cpp
		src/sqlite.cpp
		"${stubs}"
		"${generated}/stubs.def"
	)
	target_include_directories(${name} PRIVATE "${generated}")
	target_link_libraries(${name} PRIVATE minhook)
	target_compile_definitions(${name} PRIVATE EXPORT_COUNT=${export_count})
endfunction()

# The DLL that the one above loads for a local game, with the hooks it adds.
function(add_local_game_dll name hooks)
	add_library(${name} SHARED
		${hooks}
		src/game-files.cpp
		src/hooks.cpp
		src/local-game-main.cpp
		src/log.cpp
	)
	target_link_libraries(${name} PRIVATE minhook)
endfunction()

set(mod_binaries "$<1:${CMAKE_SOURCE_DIR}/../mod/Binaries/Win64>")

add_game_dll(diplomacy src/diplomacy.cpp)
set_target_properties(diplomacy PROPERTIES
	OUTPUT_NAME GameCore_XP2_SentientSystems_FinalRelease
	RUNTIME_OUTPUT_DIRECTORY "${mod_binaries}"
)
add_local_game_dll(local_game "src/local-game.cpp;src/held-requests.cpp;src/statements.cpp")
set_target_properties(local_game PROPERTIES
	OUTPUT_NAME SentientSystemsLocalGame
	RUNTIME_OUTPUT_DIRECTORY "${mod_binaries}"
)
# MinHook's license has to go with each DLL that holds its code.
add_custom_command(TARGET diplomacy POST_BUILD
	COMMAND "${CMAKE_COMMAND}" -E copy_if_different "${CMAKE_SOURCE_DIR}/minhook/LICENSE.txt" "$<TARGET_FILE_DIR:diplomacy>/MinHook-LICENSE.txt"
	VERBATIM
)

enable_testing()

# Folders laid out as the game's are, because the DLL finds the game from them.
set(game "${CMAKE_BINARY_DIR}/game")
set(empty_game "${CMAKE_BINARY_DIR}/empty-game")

add_library(stand_in SHARED test/stand-in.cpp "${generated}/stand-in.def")
target_include_directories(stand_in PRIVATE "${generated}")
set_target_properties(stand_in PROPERTIES
	OUTPUT_NAME GameCore_XP2_FinalRelease
	RUNTIME_OUTPUT_DIRECTORY "$<1:${game}/DLC/Expansion2/Binaries/Win64>"
)

# Another mod's DLL has one export of its own and forwards one to the game's.
add_library(other_mod SHARED test/other-mod.cpp test/other-mod.def)

add_game_dll(hooked test/hooked-functions.cpp)
add_local_game_dll(hooked_local_game test/hooked-local-game.cpp)

function(add_dll_test name folder)
	add_executable(${name} test/${name}.test.cpp)
	target_include_directories(${name} PRIVATE "${generated}")
	set_target_properties(${name} PROPERTIES RUNTIME_OUTPUT_DIRECTORY "$<1:${folder}/Base/Binaries/Win64Steam>")
	add_dependencies(${name} diplomacy stand_in)
	add_test(NAME ${name} COMMAND ${name} "$<TARGET_FILE:diplomacy>" "${folder}" ${ARGN})
	set_tests_properties(${name} PROPERTIES TIMEOUT 30)
endfunction()

add_dll_test(pass-through "${game}")
add_dll_test(missing-game-dll "${empty_game}")
add_dll_test(diplomacy-hooks "${game}")
target_sources(diplomacy-hooks PRIVATE src/diplomacy.cpp)
add_dll_test(local-game-hooks "${game}")
target_sources(local-game-hooks PRIVATE src/local-game.cpp src/held-requests.cpp src/statements.cpp)
add_dll_test(held-requests "${game}")
target_sources(held-requests PRIVATE src/held-requests.cpp src/statements.cpp)
add_dll_test(hooks "${game}" "$<TARGET_FILE:hooked>")
add_dependencies(hooks hooked)
add_dll_test(local-game-dll "${game}" "$<TARGET_FILE:hooked>" "$<TARGET_FILE:local_game>" "$<TARGET_FILE:hooked_local_game>")
add_dependencies(local-game-dll hooked local_game hooked_local_game)
add_dll_test(next-dll "${game}" "$<TARGET_FILE:other_mod>" "${CMAKE_SOURCE_DIR}/SentientSystemsAgents_GameCore.sql")
add_dependencies(next-dll other_mod)
