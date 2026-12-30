-- Events: docs/design/core/mod/state.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Text")

-- A global, so including this file again keeps them.
SentientSystems_EventMessages = SentientSystems_EventMessages or {}

-- As RockBandPopup.lua shows them.
local CONCERT_OUTCOMES = {
	{
		key = "LOC_ROCK_CONCERT_RESULT_PROMOTION",
		applies = function(result, band)
			return result.ExtraPromotion and band ~= nil and not band:IsMaxPromotions()
		end,
	},
	{
		key = "LOC_ROCK_CONCERT_RESULT_LEVEL_UP",
		applies = function(result, band)
			return result.GainsLevel and band ~= nil and not band:IsMaxLevel()
		end,
	},
	{
		key = "LOC_ROCK_CONCERT_RESULT_UNIT_LOST",
		applies = function(result)
			return result.Dies
		end,
	},
}

local function AddEventMessage(playerID, kind, text)
	SentientSystems_EventMessages = SentientSystems_AddRecent(SentientSystems_EventMessages, {
		player = playerID,
		turn = Game.GetCurrentGameTurn(),
		kind = kind,
		text = text,
	})
end

local function GetCivShortName(playerID)
	local config = PlayerConfigurations[playerID]

	return config ~= nil and config:GetCivilizationShortDescription() or ""
end

-- The event's unit ID doesn't find the unit under its new owner.
function SentientSystems_NoteUnitLost(playerID, capturerID)
	AddEventMessage(playerID, "unitLost", SentientSystems_LookupText("LOC_UNIT_CAPTURED", GetCivShortName(capturerID)))
end

function SentientSystems_NoteUnitCaptured(playerID, ownerID)
	AddEventMessage(playerID, "unitCaptured", SentientSystems_LookupText("LOC_CAPTURE_UNIT", GetCivShortName(ownerID)))
end

function SentientSystems_NoteMoveCancelled(playerID, unit, x, y)
	local type = GameInfo.Units[unit:GetType()].UnitType
	local text = string.format("Unit %d (%s) at (%d, %d) can't reach (%d, %d), so its move was cancelled. Give it new orders.", unit:GetID(), type, unit:GetX(), unit:GetY(), x, y)

	AddEventMessage(playerID, "moveCancelled", text)
end

-- Held requests: docs/design/architecture/held-requests.md
function SentientSystems_NoteRequestFailed(playerID, label, reason)
	AddEventMessage(playerID, "requestFailed", "Your held " .. label .. " didn't go out: " .. reason)
end

local function FindVillageReward(hash)
	for row in GameInfo.GoodyHutSubTypes() do
		if DB.MakeHash(row.SubTypeGoodyHut) == hash then
			return row
		end
	end

	return nil
end

-- No UI script builds the reward text: docs/findings/state/village-rewards.md
function SentientSystems_NoteVillageReward(playerID, unitID, subTypeHash)
	local row = FindVillageReward(subTypeHash)
	local unit = UnitManager.GetUnit(playerID, unitID)
	local name = row and row.SubTypeGoodyHut or ""
	local source = name:find("^METEOR_") and "A meteor site" or "A tribal village"
	local place = unit and string.format(" at (%d, %d)", unit:GetX(), unit:GetY()) or ""
	local reward = row and name:gsub("^GOODYHUT_", ""):gsub("_", " "):lower() or "a reward the core mod doesn't know"
	local text = source .. place .. " gave " .. reward .. "."
	-- Most descriptions have a key with empty text, or no key.
	local description = row and row.Description and Locale.HasTextKey(row.Description) and SentientSystems_LookupText(row.Description) or ""

	if description ~= "" then
		text = text .. " " .. description
	end

	AddEventMessage(playerID, "village", text)
end

-- Call it from PostTourismBomb, while the band is still on the map.
function SentientSystems_NoteConcert(playerID, unitID, resultID, tourism)
	local result = GameInfo.Unit_RockbandResults_XP2[resultID]

	if result == nil then
		return
	end

	local unit = Players[playerID]:GetUnits():FindID(unitID)
	local band = unit and unit:GetRockBand()
	local lines = {
		SentientSystems_LookupText(result.Name) .. ": " .. SentientSystems_LookupText(result.Description),
		SentientSystems_LookupText("LOC_ROCK_CONCERT_RESULT_TOURISM") .. ": " .. tourism,
		SentientSystems_LookupText("LOC_ROCK_CONCERT_RESULT_ALBUMS") .. ": " .. result.AlbumSales,
	}

	for _, outcome in ipairs(CONCERT_OUTCOMES) do
		if outcome.applies(result, band) then
			lines[#lines + 1] = SentientSystems_LookupText(outcome.key)
		end
	end

	AddEventMessage(playerID, "concert", table.concat(lines, "\n"))
end

function SentientSystems_GetEventMessages(playerID)
	local turn = Game.GetCurrentGameTurn()
	local list = {}

	for _, message in ipairs(SentientSystems_EventMessages) do
		if message.player == playerID and message.turn >= turn - 1 then
			list[#list + 1] = { turn = message.turn, kind = message.kind, text = message.text }
		end
	end

	return list
end
