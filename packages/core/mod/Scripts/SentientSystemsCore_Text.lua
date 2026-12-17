-- Game text: docs/design/core/mod/README.md#game-text

include("SentientSystemsCore_Common")

local CHARS = SENTIENTSYSTEMS_CHARS
local SPACE = "[" .. CHARS.space .. "]"
local WORD = "[" .. CHARS.letter .. "]+"

local LIST_MARKERS = { bullet = true, bolt = true }

local DROPPED = { checkmark = true, checkmarkblue = true }

local ALIASES = {
	citizen = { "Population" },
	pressureup = { "Rising" },
	pressuredown = { "Falling" },
	strength = { "Combat", "Defense" },
	greatperson = { "Great People" },
	techboosted = { "Eureka" },
	civicboosted = { "Inspiration" },
	religion = { "Religious" },
	favor = { "Diplomatic Favor" },
	stat_grievance = { "Grievances" },
}

local PREFIXES = { "resource", "district", "greatwork" }

-- Multi-word names, as the game's font icons spell them.
local MULTIWORD = {
	"GreatPerson", "TradeRoute", "TradingPost", "FoodPerTurn", "FoodSurplus",
	"FoodDeficit", "InfluencePerTurn", "CivicBoosted", "TechBoosted",
	"GreatAdmiral", "GreatArtist", "GreatEngineer", "GreatGeneral",
	"GreatMerchant", "GreatMusician", "GreatProphet", "GreatScientist",
	"GreatWriter", "CityStateQuest", "HousingInsufficient",
	"AmenitiesInsufficient", "UnderSiege",
}

local MULTIWORD_BY_LOWER = {}

for _, name in ipairs(MULTIWORD) do
	MULTIWORD_BY_LOWER[name:lower()] = name
end

local function GetCapitalsName(name)
	local spelled = MULTIWORD_BY_LOWER[name:lower()]

	if spelled ~= nil then
		return spelled
	end

	return (name:lower():gsub("_", " "):gsub("([" .. CHARS.alpha .. "])([" .. CHARS.alpha .. "]*)", function(first, rest)
		return first:upper() .. rest
	end))
end

local function SplitName(name)
	if not name:find("[" .. CHARS.lower .. "]") then
		name = GetCapitalsName(name)
	end

	name = name:gsub("_?Large$", ""):gsub("_", " ")

	return (name:gsub("([" .. CHARS.lower .. "])([" .. CHARS.upper .. "])", "%1 %2"))
end

local function GetIconName(icon)
	local lower = icon:lower()

	for _, prefix in ipairs(PREFIXES) do
		if lower:sub(1, #prefix + 1) == prefix .. "_" then
			return SplitName(icon:sub(#prefix + 2)), SplitName(icon:sub(1, #prefix))
		end
	end

	return SplitName(icon), nil
end

local function Stem(word)
	word = word:lower()

	if word:match("ies$") then
		return word:sub(1, -4) .. "y"
	elseif word:match("[^s]s$") then
		return word:sub(1, -2)
	end

	return word
end

local function StartsWithWords(text, phrase)
	local position = 1

	for word in phrase:gmatch(WORD) do
		local _, last, found = text:find("^" .. SPACE .. "*(" .. WORD .. ")", position)

		if found == nil or Stem(found) ~= Stem(word) then
			return false
		end

		position = last + 1
	end

	return true
end

local function EndsWithWords(text, phrase)
	local words = {}

	for word in phrase:gmatch(WORD) do
		words[#words + 1] = word
	end

	for i = #words, 1, -1 do
		local before, found = text:match("^(.-)(" .. WORD .. ")" .. SPACE .. "*$")

		if found == nil or Stem(found) ~= Stem(words[i]) then
			return false
		end

		text = before
	end

	return true
end

local function GetPhrases(key, name, prefix)
	local phrases = { name, prefix }

	for _, alias in ipairs(ALIASES[key] or {}) do
		phrases[#phrases + 1] = alias
	end

	return phrases
end

local function IsFollowedByName(rest, phrases)
	local named = rest:match("^[%+%-]?[" .. CHARS.digit .. "%.,]+" .. SPACE .. "*(.*)$") or rest

	for _, phrase in ipairs(phrases) do
		if StartsWithWords(rest, phrase) or StartsWithWords(named, phrase) then
			return true
		end
	end

	return false
end

local function IsPrecededByName(before, phrases)
	for _, phrase in ipairs(phrases) do
		if EndsWithWords(before, phrase) then
			return true
		end
	end

	return false
end

local function CleanLine(line, keepMarkers)
	local result, position = "", 1

	line = line:gsub("%[COLOR[_:][" .. CHARS.name .. "]+%]", ""):gsub("%[ENDCOLOR%]", ""):gsub("%[SIZE_[" .. CHARS.digit .. "]+%]", "")

	while true do
		local first, last, icon = line:find("%[ICON_([" .. CHARS.name .. "]+)%]", position)

		if first == nil then
			return result .. line:sub(position)
		end

		result = result .. line:sub(position, first - 1)

		local key = icon:lower()
		local name, prefix = GetIconName(icon)
		local rest = line:sub(last + 1)
		local text = rest:match("^" .. SPACE .. "*(.*)$")
		local phrases = GetPhrases(key, name, prefix)
		local replacement = name
		local skipSpace = false

		if DROPPED[key] or IsFollowedByName(text, phrases) then
			replacement, skipSpace = "", true
		elseif IsPrecededByName(result, phrases) then
			replacement, skipSpace = "", true

			if text:match("^[%.,;:%)]") then
				result = result:gsub(SPACE .. "+$", "")
			end
		elseif LIST_MARKERS[key] then
			if keepMarkers and result:match("^" .. SPACE .. "*$") then
				replacement = "-"
			else
				replacement, skipSpace = "", true
			end
		end

		result = result .. replacement
		position = last + 1 + (skipSpace and #rest - #text or 0)
	end
end

local function EachLine(tooltip, handle)
	for line in (tooltip .. "[NEWLINE]"):gmatch("(.-)%[NEWLINE%]") do
		handle(line)
	end
end

function SentientSystems_CleanText(text)
	if text == nil then
		return nil
	end

	local lines = {}

	EachLine(text, function(line)
		lines[#lines + 1] = CleanLine(line, true)
	end)

	local cleaned = table.concat(lines, "\n")

	return cleaned ~= "" and cleaned or nil
end

-- Leaves out the dash cleaned text has for a list marker.
function SentientSystems_GetTooltipLines(tooltip)
	local lines = {}

	EachLine(tooltip, function(line)
		line = CleanLine(line, false):match("^" .. SPACE .. "*(.-)" .. SPACE .. "*$")

		if line ~= "" then
			lines[#lines + 1] = line
		end
	end)

	return lines
end

-- Always returns text, empty for a blank text.
function SentientSystems_LookupText(key, ...)
	return SentientSystems_CleanText(Locale.Lookup(key, ...)) or ""
end

-- key differs for a city command, a unit command, and an operation.
function SentientSystems_GetFailureReasons(results, key, separator)
	local reasons = {}

	for i, reason in ipairs(results and results[key] or {}) do
		reasons[i] = SentientSystems_LookupText(reason)
	end

	if separator == nil then
		return reasons
	end

	return #reasons > 0 and table.concat(reasons, separator) or nil
end
