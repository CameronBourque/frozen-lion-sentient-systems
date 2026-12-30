-- City banners: docs/design/agents/cover-and-spectator.md#the-pause-at-a-switch

local GameUI = UI
local GameOnLocalPlayerChanged = OnLocalPlayerChanged

local function SkipCall() end

local SwitchUI = setmetatable({ RefreshColorSet = SkipCall, RebuildColorDB = SkipCall }, { __index = GameUI })

-- A new city needs them: docs/findings/lua/computer-slots/switch-pause.md
function OnLocalPlayerChanged(...)
	UI = SwitchUI

	local ok, message = pcall(GameOnLocalPlayerChanged, ...)

	UI = GameUI

	if not ok then
		error(message, 0)
	end
end
