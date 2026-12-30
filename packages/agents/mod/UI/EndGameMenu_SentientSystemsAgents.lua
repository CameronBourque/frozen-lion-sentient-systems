-- Game over screen: docs/design/agents/cover-and-spectator.md#game-over-screen

include("SentientSystemsAgents_Seats")
include("SentientSystemsAgents_Viewer")

local GameOnPlayerDefeat = OnPlayerDefeat

SentientSystems_ReadViewer()

local function IsLastPerson(playerID)
	local _, people = SentientSystems_GetMarkedSeats()
	local isPerson = false

	for _, personID in ipairs(people) do
		if personID == playerID then
			isPerson = true
		elseif Players[personID]:IsAlive() then
			return false
		end
	end

	return isPerson
end

-- The game shows a defeat only to the player it names.
function OnPlayerDefeat(playerID, ...)
	if IsLastPerson(playerID) then
		GameOnPlayerDefeat(SentientSystems_GetViewer(), ...)
	end
end
