-- Pending load: docs/design/agents/slot-type/game-modes.md#starts-and-loads

-- The game's cache outlives a game: docs/findings/lua/in-game-load.md
local NAME = "SentientSystemsAgents_PendingLoad"

function SentientSystems_SetPendingLoad(file)
	LuaEvents.GameDebug_AddValue(NAME, "file", file)
end

function SentientSystems_TakePendingLoad()
	local pending

	local function ReadPendingLoad(name, values)
		if name == NAME then
			pending = values.file
		end
	end

	-- A read of a missing entry logs an error, so this makes one.
	LuaEvents.GameDebug_AddValue(NAME, "isRead", true)
	LuaEvents.GameDebug_Return.Add(ReadPendingLoad)
	LuaEvents.GameDebug_GetValues(NAME)
	LuaEvents.GameDebug_Return.Remove(ReadPendingLoad)
	SentientSystems_SetPendingLoad(nil)

	return pending
end
