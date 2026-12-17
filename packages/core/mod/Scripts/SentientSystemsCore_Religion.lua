-- Religion rules: docs/findings/choices/religion.md

-- As CanSelectBelief in PantheonChooser.lua.
function SentientSystems_IsBeliefTaken(gameReligion, index)
	return gameReligion:IsInSomePantheon(index) or gameReligion:IsInSomeReligion(index)
end

local function CountBeliefs(playerID)
	for _, entry in ipairs(Game.GetReligion():GetReligions()) do
		if entry.Founder == playerID then
			return #entry.Beliefs
		end
	end

	return 0
end

-- As ViewMyReligion in ReligionScreen.lua.
function SentientSystems_GetBeliefPicks(player)
	return player:GetReligion():GetNumBeliefsEarned() - CountBeliefs(player:GetID())
end
