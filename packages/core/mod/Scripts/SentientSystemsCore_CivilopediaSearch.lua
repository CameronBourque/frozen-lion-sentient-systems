-- Search: docs/findings/civilopedia.md#search

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")
SentientSystems_Include("SentientSystemsCore_Civilopedia")

local MAX_RESULTS = 10

-- In bytes.
local MAX_SNIPPET = 200

-- Our own search context, apart from the Civilopedia screen's.
local SEARCH_CONTEXT = "SentientSystemsLookup"

-- The game builds a new UI state for each load, so a load starts with nil.
local indexed = nil

-- With its text as the description, so search matches the text too.
local function IndexPages()
	if Search == nil then
		SentientSystems_Print("ERROR", "SentientSystems_Lookup", "the game has no Search, so the lookup matches page IDs and titles only")

		return false
	end

	Search.DestroyContext(SEARCH_CONTEXT)
	Search.CreateContext(SEARCH_CONTEXT, "", "", "...")

	for _, page in ipairs(SentientSystems_GetCivilopedia().pages) do
		Search.AddData(SEARCH_CONTEXT, page.sectionID .. "|" .. page.pageID, page.title, page.text or "", page.terms)
	end

	Search.Optimize(SEARCH_CONTEXT)

	return true
end

local function GetFirstSentence(text)
	if text == nil then
		return nil
	end

	local sentence = text:match("^(.-[%.!?])[" .. SENTIENTSYSTEMS_CHARS.space .. "]") or text:match("^[^\n]*")

	if #sentence > MAX_SNIPPET then
		sentence = SentientSystems_CutText(sentence, MAX_SNIPPET) .. "..."
	end

	return sentence
end

local function SearchText(query)
	local found = {}

	for _, result in ipairs(Search.Search(SEARCH_CONTEXT, query) or {}) do
		local sectionID, pageID = result[1]:match("^([^|]+)|(.+)$")
		local page = SentientSystems_GetCivilopediaPage(sectionID, pageID)

		if page ~= nil then
			local excerpt = result[3]

			found[#found + 1] = { page = page, snippet = excerpt ~= "" and excerpt or nil }
		end
	end

	return found
end

local function FindPages(test)
	local found = {}

	for _, page in ipairs(SentientSystems_GetCivilopedia().pages) do
		if test(page.pageID:lower(), page.title:lower()) then
			found[#found + 1] = { page = page }
		end
	end

	return found
end

-- The ranking: docs/design/core/mod/civilopedia.md
local function GetMatchLists(query)
	local lower = query:lower()

	return {
		FindPages(function(pageID)
			return pageID == lower
		end),
		FindPages(function(_, title)
			return title:sub(1, #lower) == lower
		end),
		FindPages(function(_, title)
			return title:find(lower, 1, true) ~= nil
		end),
		indexed and SearchText(query) or {},
		FindPages(function(pageID)
			return pageID:find(lower, 1, true) ~= nil
		end),
	}
end

function SentientSystems_Lookup(query)
	query = tostring(query or ""):match("^[" .. SENTIENTSYSTEMS_CHARS.space .. "]*(.-)[" .. SENTIENTSYSTEMS_CHARS.space .. "]*$")

	if indexed == nil and query ~= "" then
		indexed = IndexPages()
	end

	local results, seen = {}, {}

	for _, list in ipairs(query ~= "" and GetMatchLists(query) or {}) do
		for _, match in ipairs(list) do
			local page = match.page
			local key = page.sectionID .. "|" .. page.pageID

			if #results < MAX_RESULTS and not seen[key] then
				seen[key] = true
				results[#results + 1] = {
					sectionID = page.sectionID,
					pageID = page.pageID,
					title = page.title,
					snippet = match.snippet or GetFirstSentence(page.text),
				}
			end
		end
	end

	return SentientSystems_EncodeJson({ results = results })
end
