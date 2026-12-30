local Game = require("Game")

local env
local calls
local fails

setup(function()
	Game.addMod("packages/agents/mod/SentientSystemsAgents.modinfo")
end)

local function Note(name)
	return function(...)
		calls[#calls + 1] = { name, ... }
	end
end

-- As the Barbarian Clans mode does for each banner.
local function MakeBanner(cityID)
	env.UI.RefreshColorSet()
	env.UI.RebuildColorDB()
	env.UI.AddBanner(cityID)
end

before_each(function()
	env = Game.new()
	calls = {}
	fails = false
	env.UI = { RefreshColorSet = Note("refresh"), RebuildColorDB = Note("rebuild"), AddBanner = Note("banner") }
	env.OnLocalPlayerChanged = function(playerID, previousID)
		calls[#calls + 1] = { "switch", playerID, previousID }
		MakeBanner(1)

		if fails then
			error("no banner")
		end

		MakeBanner(2)
	end
	Game.run(env, "UI/CityBannerManager_SentientSystemsAgents.lua")
end)

describe("the city banners", function()
	it("are built at a switch with no color calls", function()
		env.OnLocalPlayerChanged(1, 0)

		assert.same({ { "switch", 1, 0 }, { "banner", 1 }, { "banner", 2 } }, calls)
	end)

	it("load the colors for a new city, also after a switch", function()
		MakeBanner(3)
		env.OnLocalPlayerChanged(1, 0)
		calls = {}
		MakeBanner(4)

		assert.same({ { "refresh" }, { "rebuild" }, { "banner", 4 } }, calls)
	end)

	it("load the colors again after a switch that failed, and pass on its error", function()
		fails = true

		assert.has_error(function()
			env.OnLocalPlayerChanged(1, 0)
		end)

		calls = {}
		MakeBanner(4)

		assert.same({ { "refresh" }, { "rebuild" }, { "banner", 4 } }, calls)
	end)
end)
