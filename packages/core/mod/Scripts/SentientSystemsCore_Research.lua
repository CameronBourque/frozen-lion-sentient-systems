-- Research calls: docs/findings/choices/research.md

include("SentientSystemsCore_Common")

-- Without Tech and Civic Shuffle a store may lack IsTechRevealed.
SENTIENTSYSTEMS_RESEARCH_KINDS = {
	tech = {
		name = "tech",
		choice = "techs",
		rows = function()
			return GameInfo.Technologies()
		end,
		row = function(typeName)
			return GameInfo.Technologies[typeName]
		end,
		typeColumn = "TechnologyType",
		store = function(player)
			return player:GetTechs()
		end,
		current = function(store)
			return store:GetResearchingTech()
		end,
		canProgress = function(store, index)
			return store:CanResearch(index)
		end,
		has = function(store, index)
			return store:HasTech(index)
		end,
		revealed = function(store, index)
			return store.IsTechRevealed == nil or store:IsTechRevealed(index)
		end,
		path = function(store, hash)
			return store:GetResearchPath(hash)
		end,
		queue = function(store)
			return store:GetResearchQueue()
		end,
		cost = function(store, index)
			return store:GetResearchCost(index)
		end,
		progress = function(store, index)
			return store:GetResearchProgress(index)
		end,
		turns = function(store, index)
			return store:GetTurnsToResearch(index)
		end,
		recommendations = function(strategicAI)
			return strategicAI:GetTechRecommendations()
		end,
		hashField = "TechHash",
		-- Read when called, as the file may load later.
		unlocksFunction = function()
			return GetUnlockablesForTech
		end,
		operation = "RESEARCH",
		parameter = "PARAM_TECH_TYPE",
	},
	civic = {
		name = "civic",
		choice = "civics",
		rows = function()
			return GameInfo.Civics()
		end,
		row = function(typeName)
			return GameInfo.Civics[typeName]
		end,
		typeColumn = "CivicType",
		store = function(player)
			return player:GetCulture()
		end,
		current = function(store)
			return store:GetProgressingCivic()
		end,
		canProgress = function(store, index)
			return store:CanProgress(index)
		end,
		has = function(store, index)
			return store:HasCivic(index)
		end,
		revealed = function(store, index)
			return store.IsCivicRevealed == nil or store:IsCivicRevealed(index)
		end,
		path = function(store, hash)
			return store:GetCivicPath(hash)
		end,
		queue = function(store)
			return store:GetCivicQueue()
		end,
		cost = function(store, index)
			return store:GetCultureCost(index)
		end,
		progress = function(store, index)
			return store:GetCulturalProgress(index)
		end,
		turns = function(store, index)
			return store:GetTurnsToProgressCivic(index)
		end,
		recommendations = function(strategicAI)
			return strategicAI:GetCivicsRecommendations()
		end,
		hashField = "CivicHash",
		unlocksFunction = function()
			return GetUnlockablesForCivic
		end,
		operation = "PROGRESS_CIVIC",
		parameter = "PARAM_CIVIC_TYPE",
	},
}
