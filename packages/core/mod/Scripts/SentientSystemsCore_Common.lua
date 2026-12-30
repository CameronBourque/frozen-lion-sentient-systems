-- Shared helpers and tagged lines: docs/design/core/mod/lines/README.md

SENTIENTSYSTEMS_TAG = "[SENTIENTSYSTEMS]"

-- Classes match by code page: docs/findings/lua/patterns.md
SENTIENTSYSTEMS_CHARS = {
	-- Bytes 0 to 31 and 127. %z is byte 0 in a Lua 5.1 pattern.
	control = "%z\1-\31\127",
	space = " \t\n\r\f\v",
	digit = "0-9",
	lower = "a-z",
	upper = "A-Z",
	alpha = "A-Za-z",
	name = "A-Za-z0-9_",
	-- Combine it with no other set.
	letter = "^%z\1-\64\91-\96\123-\127",
	magic = "%^%$%(%)%%%.%[%]%*%+%-%?",
}

function SentientSystems_Print(...)
	local parts = { SENTIENTSYSTEMS_TAG }

	for i = 1, select("#", ...) do
		parts[#parts + 1] = tostring(select(i, ...))
	end

	print(table.concat(parts, " "))
end

-- include raises no error for a missing file: docs/findings/lua/contexts.md
function SentientSystems_Include(name)
	local loaded = include(name)

	if loaded == nil or #loaded == 0 then
		SentientSystems_Print("ERROR", "include", "found no file named " .. name .. ". After you add a file to the .modinfo, restart the game")
	end

	return loaded
end

-- Governments_XP2 comes only with the expansion.
function SentientSystems_HasExpansion2()
	return GameInfo.Governments_XP2 ~= nil
end

-- Some screen calls crash with nothing waiting: docs/findings/choices/spies.md
function SentientSystems_HasBlocker(playerID, ...)
	local values = {}

	for _, name in ipairs({ ... }) do
		if EndTurnBlockingTypes[name] ~= nil then
			values[EndTurnBlockingTypes[name]] = true
		end
	end

	for _, value in ipairs(NotificationManager.GetAllEndTurnBlocking(playerID) or {}) do
		if values[value] then
			return true
		end
	end

	return false
end

-- Keeps only the items from the item's turn and the turn before.
function SentientSystems_AddRecent(list, item)
	local kept = {}

	for _, old in ipairs(list) do
		if old.turn >= item.turn - 1 then
			kept[#kept + 1] = old
		end
	end

	kept[#kept + 1] = item

	return kept
end

function SentientSystems_Contains(list, value)
	for _, item in ipairs(list) do
		if item == value then
			return true
		end
	end

	return false
end

-- A raw % prints garbage or crashes: docs/findings/tuner/printing.md
local function EscapeLine(text)
	return (text:gsub("\\", "\\\\"):gsub("\r?\n", "\\n"):gsub("%%", "\\p"))
end

-- name is needed, because a Lua function doesn't know its own.
function SentientSystems_CatchErrors(name, handler)
	return function(...)
		local ok, err = pcall(handler, ...)

		if not ok then
			SentientSystems_Print("ERROR", name, EscapeLine(tostring(err)))
		end
	end
end
