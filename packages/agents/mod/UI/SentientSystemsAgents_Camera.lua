-- Camera: docs/design/agents/turn-loop/turn-ends.md#the-local-seat

-- Only while a switch goes on.
local heldX, heldY = nil, nil

function SentientSystems_HoldCamera()
	heldX, heldY = UI.GetMapLookAtWorldTarget()
end

function SentientSystems_ReturnCamera()
	if heldX == nil then
		return
	end

	-- Without true, it jumps: docs/findings/tuner/your-screen-switch.md
	UI.LookAtPosition(heldX, heldY, true)
	heldX, heldY = nil, nil
end
