-- Game facts: docs/design/core/mod/game.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")

function SentientSystems_GetGame()
	return SentientSystems_EncodeJson({
		turn = Game.GetCurrentGameTurn(),
		localPlayer = Game.GetLocalPlayer(),
	})
end
