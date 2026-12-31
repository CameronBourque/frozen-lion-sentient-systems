-- The game's Lua: docs/findings/lua/dialect.md#lua-51-comparison

local Game = {}

local MOD_ROOT = debug.getinfo(1, "S").source:match("^@(.*)Test[/\\][^/\\]*$")
local CORE_MODINFO = MOD_ROOT .. "SentientSystemsCore.modinfo"

-- Unchecked game functions stay out until a test needs them.
local GLOBALS = {
	"_VERSION", "assert", "collectgarbage", "error", "getmetatable", "ipairs", "loadstring", "next",
	"pairs", "pcall", "rawequal", "rawget", "rawset", "select", "setmetatable", "tonumber",
	"tostring", "type", "unpack", "xpcall", "coroutine", "math", "os",
}

-- Lua fixtures: docs/rules/testing.md
local FIXTURES = MOD_ROOT .. "../bridge/test/lua-fixtures/"

local RECORDED = {
	"GetGame",
	"GetCheckpoints",
	"GetState",
	"GetChoices",
	"GetTechTree",
	"GetCivicTree",
	"GetGovernorTree",
	"GetPlacement",
	"GetMetrics",
	"GetReplayData",
	"GetCityRoutes",
	"GetGreatWorkMoves",
	"GetChanged",
	"Lookup",
	"LookupPage",
	"LookupSections",
	"LookupSection",
}

-- By "call/file".
local recorded = {}

-- A file can load in the front end and in game, in an action for each.
local function ReadPaths(modinfo, pattern)
	local file = assert(io.open(modinfo))
	local text = file:read("*a")
	local paths = {}
	local seen = {}

	file:close()

	for block in text:gmatch(pattern) do
		for path in block:gmatch("<File>(.-)</File>") do
			if not seen[path] then
				seen[path] = true
				paths[#paths + 1] = path
			end
		end
	end

	return paths
end

function Game.fileLists(modinfo)
	modinfo = modinfo or CORE_MODINFO

	return {
		imports = ReadPaths(modinfo, "<ImportFiles.-</ImportFiles>"),
		files = ReadPaths(modinfo, "<Files>.-</Files>"),
		gameplay = ReadPaths(modinfo, "<AddGameplayScripts.-</AddGameplayScripts>"),
	}
end

-- The mod folder of each path in Files.
local roots = {}

-- The game's include finds only these files, by name, in every mod.
local imports = {}

local function AddUnique(map, key, value)
	assert(map[key] == nil, "two mods list " .. key)
	map[key] = value
end

-- Second mod: docs/rules/testing.md
function Game.addMod(modinfo)
	local root = modinfo:match("^(.*[/\\])")
	local lists = Game.fileLists(modinfo)

	for _, path in ipairs(lists.imports) do
		local name = path:match("([^/]+)%.lua$")

		if name then
			AddUnique(imports, name, path)
		end
	end

	for _, path in ipairs(lists.files) do
		AddUnique(roots, path, root)
	end
end

Game.addMod(CORE_MODINFO)

local function Copy(source)
	local copy = {}

	for key, value in pairs(source) do
		copy[key] = value
	end

	return copy
end

local function TestName()
	local level = 3

	while debug.getinfo(level, "S") do
		local name = debug.getinfo(level, "S").source:match("([^/\\]+)%.test%.lua$")

		if name then
			return name
		end

		level = level + 1
	end

	return "unknown"
end

-- Writes nothing without the folder, as when busted runs on its own.
local function Record(call, json)
	local name = TestName()
	local key = call .. "/" .. name
	local count = (recorded[key] or 0) + 1
	local file = io.open(FIXTURES .. call .. "." .. name .. "-" .. count .. ".json", "w")

	recorded[key] = count

	if file then
		file:write(json)
		file:close()
	end
end

-- Every action's result passes through RunAction, which names the action.
local function WrapActions(env)
	local original = env.SentientSystems_RunAction

	if original and not recorded[original] then
		local wrapper = function(name, ...)
			local json = original(name, ...)

			Record(name, json)

			return json
		end

		recorded[wrapper] = true
		env.SentientSystems_RunAction = wrapper
	end
end

local function WrapRecorded(env)
	WrapActions(env)

	for _, call in ipairs(RECORDED) do
		local original = env["SentientSystems_" .. call]

		if original and not recorded[original] then
			local wrapper = function(...)
				local json = original(...)

				if type(json) == "string" then
					Record(call, json)
				end

				return json
			end

			recorded[wrapper] = true
			env["SentientSystems_" .. call] = wrapper
		end
	end
end

-- include returns an empty list for an unknown name, as the game does.
function Game.new()
	local env = { printed = {} }

	for _, name in ipairs(GLOBALS) do
		env[name] = _G[name]
	end

	env.string = Copy(string)
	env.string.gfind = nil
	env.table = Copy(table)
	env.table.getn = nil

	-- The game joins print's arguments with tabs, as Lua does.
	function env.print(...)
		local parts = {}

		for i = 1, select("#", ...) do
			parts[i] = tostring(select(i, ...))
		end

		env.printed[#env.printed + 1] = table.concat(parts, "\t")
	end

	function env.include(name)
		local path = imports[name]

		if path == nil then
			return {}
		end

		Game.run(env, path)

		return { roots[path] .. path }
	end

	return env
end

-- Compiled once per run; setfenv gives each run its own environment.
local chunks = {}

function Game.run(env, path)
	local chunk = chunks[path]

	if chunk == nil then
		local root = assert(roots[path], "no mod lists " .. path)

		chunk = assert(loadfile(root .. path))
		chunks[path] = chunk
	end

	setfenv(chunk, env)
	chunk()
	WrapRecorded(env)
end

return Game
