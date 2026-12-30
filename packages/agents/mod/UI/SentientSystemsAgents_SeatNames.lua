-- Seat names: docs/design/agents/slot-type/agent-option.md#names

-- The game's own key: docs/findings/tuner/player-names.md
local NAME = "NICK_NAME"

local DEFAULT_PREFIX = Locale.Lookup("LOC_HOTSEAT_DEFAULT_PLAYER_NAME") .. " "

local function IsBlank(name)
	return name:gsub(" ", "") == ""
end

local function IsNumbered(name)
	return name:sub(1, #DEFAULT_PREFIX) == DEFAULT_PREFIX and tonumber(name:sub(#DEFAULT_PREFIX + 1)) ~= nil
end

function SentientSystems_SetSeatName(config, name)
	config:SetValue(NAME, name)
end

-- You are the first person, so the others count from 2.
function SentientSystems_NumberDefaultNames(configs)
	local number = 1

	for _, config in ipairs(configs) do
		local name = config:GetNickName() or ""

		if IsBlank(name) or IsNumbered(name) then
			number = number + 1
			SentientSystems_SetSeatName(config, DEFAULT_PREFIX .. number)
		end
	end
end
