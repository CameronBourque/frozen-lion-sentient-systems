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

-- A blank name is none, so the seat can get its default.
function SentientSystems_SetSeatName(config, name)
	config:SetValue(NAME, not IsBlank(name or "") and name or nil)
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

-- Only in game, since the lobby can't tell who a random leader will be.
function SentientSystems_NameAgents(playerIDs)
	for _, playerID in ipairs(playerIDs) do
		local config = PlayerConfigurations[playerID]

		if IsBlank(config:GetNickName() or "") then
			SentientSystems_SetSeatName(config, Locale.Lookup(config:GetLeaderName()))
			-- The gameplay side, which writes the notifications, needs it.
			Network.BroadcastPlayerInfo(playerID)
		end
	end
end
