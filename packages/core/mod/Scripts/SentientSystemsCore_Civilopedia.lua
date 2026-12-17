-- Civilopedia index: docs/design/core/mod/civilopedia.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Text")

-- The Leader layout's CAPSULE and DETAILED chapters are history too.
local HISTORY_CHAPTERS = { HISTORY = true, CAPSULE = true, DETAILED = true }

-- The game builds a new UI state for each load, so a load starts with none.
local civilopedia = nil

local function PageKey(sectionID, pageID)
	return sectionID .. "|" .. pageID
end

local function FindTextKey(keys)
	for _, key in ipairs(keys) do
		if Locale.HasTextKey(key) then
			return key
		end
	end
end

-- In the order FindPageTextKey in CivilopediaSupport.lua tries them.
local function GetPageKeys(page, suffix)
	local keys = {}

	if page.prefix ~= nil then
		keys[#keys + 1] = page.prefix .. "_" .. page.pageID .. suffix
		keys[#keys + 1] = page.prefix .. suffix
	end

	keys[#keys + 1] = "LOC_PEDIA_" .. page.sectionID .. "_PAGE_" .. page.pageID .. suffix
	keys[#keys + 1] = "LOC_PEDIA_PAGE_" .. page.pageID .. suffix

	return keys
end

-- In the order FindChapterTextKey in CivilopediaSupport.lua tries them.
local function FindChapterKey(page, chapterID, tag)
	local suffix = "_CHAPTER_" .. chapterID .. "_" .. tag
	local keys = {}

	if page.prefix ~= nil then
		keys[#keys + 1] = page.prefix .. "_" .. page.pageID .. suffix
		keys[#keys + 1] = page.prefix .. suffix
	end

	keys[#keys + 1] = "LOC_PEDIA_" .. page.sectionID .. "_PAGE_" .. page.pageID .. suffix
	keys[#keys + 1] = "LOC_PEDIA_" .. page.sectionID .. "_PAGE" .. suffix
	keys[#keys + 1] = "LOC_PEDIA_PAGE_" .. page.pageID .. suffix
	keys[#keys + 1] = "LOC_PEDIA_PAGE" .. suffix

	return FindTextKey(keys)
end

-- As GetChapterBody.
local function GetChapterKeys(page, chapterID, listed)
	if listed ~= nil and listed.paragraphs ~= nil then
		return listed.paragraphs
	end

	local body = FindChapterKey(page, chapterID, "BODY")

	if body ~= nil then
		return { body }
	end

	local keys = {}

	repeat
		local key = FindChapterKey(page, chapterID, "PARA_" .. #keys + 1)

		keys[#keys + 1] = key
	until key == nil

	return keys
end

-- As GetChapterHeader and GetChapterBody.
local function GetRulesChapters(page, layoutChapters, overrides)
	local chapters = {}

	for _, chapterID in ipairs(layoutChapters[page.layout] or {}) do
		if not HISTORY_CHAPTERS[chapterID] then
			local override = overrides[PageKey(page.sectionID, page.pageID) .. "|" .. chapterID] or {}

			chapters[#chapters + 1] = {
				chapterID = chapterID,
				header = override.header or FindChapterKey(page, chapterID, "TITLE"),
				paragraphs = GetChapterKeys(page, chapterID, override),
			}
		end
	end

	return chapters
end

local function GetPageText(row, chapters)
	local parts = {}

	if row ~= nil and row.Description ~= nil then
		parts[#parts + 1] = SentientSystems_LookupText(row.Description)
	end

	for _, chapter in ipairs(chapters) do
		for _, key in ipairs(chapter.paragraphs) do
			parts[#parts + 1] = SentientSystems_LookupText(key)
		end
	end

	local text = table.concat(parts, "\n")

	return text ~= "" and text or nil
end

local function GetLayoutChapters()
	local rows = {}

	for row in GameInfo.CivilopediaPageLayoutChapters() do
		rows[#rows + 1] = row
	end

	table.sort(rows, function(a, b)
		return a.SortIndex < b.SortIndex
	end)

	local chapters = {}

	for _, row in ipairs(rows) do
		local list = chapters[row.PageLayoutId] or {}

		list[#list + 1] = row.ChapterId
		chapters[row.PageLayoutId] = list
	end

	return chapters
end

local function GetChapterOverrides()
	local overrides = {}

	local function GetOverride(row)
		local key = PageKey(row.SectionId, row.PageId) .. "|" .. row.ChapterId

		overrides[key] = overrides[key] or {}

		return overrides[key]
	end

	for row in GameInfo.CivilopediaPageChapterHeaders() do
		GetOverride(row).header = row.Header
	end

	local rows = {}

	for row in GameInfo.CivilopediaPageChapterParagraphs() do
		rows[#rows + 1] = row
	end

	table.sort(rows, function(a, b)
		return a.SortIndex < b.SortIndex
	end)

	for _, row in ipairs(rows) do
		local override = GetOverride(row)

		override.paragraphs = override.paragraphs or {}
		override.paragraphs[#override.paragraphs + 1] = row.Paragraph
	end

	return overrides
end

local function GroupKey(sectionID, groupID)
	return sectionID .. "|:" .. groupID
end

local function GetSections()
	local hidden = {}

	for row in GameInfo.CivilopediaSectionExcludes() do
		hidden[row.SectionId] = true
	end

	for row in GameInfo.CivilopediaPageExcludes() do
		hidden[PageKey(row.SectionId, row.PageId)] = true
	end

	for row in GameInfo.CivilopediaPageGroupExcludes() do
		hidden[GroupKey(row.SectionId, row.PageGroupId)] = true
	end

	local sections, byID = {}, {}

	for row in GameInfo.CivilopediaSections() do
		if not hidden[row.SectionId] then
			local section = { sectionID = row.SectionId, title = Locale.Lookup(row.Name), sortIndex = row.SortIndex }

			sections[#sections + 1] = section
			byID[row.SectionId] = section
		end
	end

	return sections, byID, hidden
end

-- As AddPage, without hidden pages, groups, or sections.
local function GetPages(byID, hidden)
	local pages = {}

	local function AddPage(page)
		local inHiddenGroup = page.groupID ~= nil and hidden[GroupKey(page.sectionID, page.groupID)]

		if byID[page.sectionID] ~= nil and not hidden[PageKey(page.sectionID, page.pageID)] and not inHiddenGroup then
			pages[#pages + 1] = page
		end
	end

	for row in GameInfo.CivilopediaPages() do
		AddPage({
			sectionID = row.SectionId,
			pageID = row.PageId,
			groupID = row.PageGroupId,
			sortIndex = row.SortIndex,
			layout = row.PageLayoutId,
			name = row.Name,
			prefix = row.TextKeyPrefix,
		})
	end

	for query in GameInfo.CivilopediaPageQueries() do
		local tableName = query.SQL:match("[Ff][Rr][Oo][Mm][" .. SENTIENTSYSTEMS_CHARS.space .. "]+([" .. SENTIENTSYSTEMS_CHARS.name .. "]+)")

		for _, row in ipairs(DB.Query(query.SQL)) do
			AddPage({
				sectionID = query.SectionId,
				pageID = row[query.PageIdColumn],
				groupID = query.PageGroupIdColumn and row[query.PageGroupIdColumn],
				sortIndex = query.SortIndexColumn and row[query.SortIndexColumn] or query.SortIndex,
				layout = row[query.PageLayoutIdColumn],
				name = row[query.NameColumn],
				prefix = query.TextKeyPrefixColumn and row[query.TextKeyPrefixColumn],
				tableName = tableName,
			})
		end
	end

	return pages
end

-- As CacheData_ProcessData looks up a group's title.
local function GetPageGroups(byID, hidden)
	local groups = {}

	local function AddGroup(sectionID, groupID, name, sortIndex)
		if byID[sectionID] ~= nil and groupID ~= nil and not hidden[GroupKey(sectionID, groupID)] then
			local titleKey = FindTextKey(GetPageKeys({ sectionID = sectionID, pageID = groupID }, "_TAB_NAME")) or name or groupID

			groups[GroupKey(sectionID, groupID)] = { title = SentientSystems_LookupText(titleKey), sortIndex = sortIndex }
		end
	end

	for row in GameInfo.CivilopediaPageGroups() do
		AddGroup(row.SectionId, row.PageGroupId, row.Name, row.SortIndex)
	end

	for query in GameInfo.CivilopediaPageGroupQueries() do
		for _, row in ipairs(DB.Query(query.SQL)) do
			local sortIndex = query.SortIndexColumn and row[query.SortIndexColumn] or query.SortIndex

			AddGroup(query.SectionId, query.PageGroupIdColumn and row[query.PageGroupIdColumn], row[query.NameColumn], sortIndex)
		end
	end

	return groups
end

local function GetSearchTerms()
	local terms = {}

	local function AddTerm(sectionID, pageID, term)
		if sectionID ~= nil and pageID ~= nil and term ~= nil then
			local key = PageKey(sectionID, pageID)
			local list = terms[key] or {}

			list[#list + 1] = Locale.Lookup(term)
			terms[key] = list
		end
	end

	for row in GameInfo.CivilopediaPageSearchTerms() do
		AddTerm(row.SectionId, row.PageId, row.Term)
	end

	for query in GameInfo.CivilopediaPageSearchTermQueries() do
		for _, row in ipairs(DB.Query(query.SQL)) do
			AddTerm(row[query.SectionIdColumn], row[query.PageIdColumn], row[query.SearchTermColumn])
		end
	end

	return terms
end

local function FillPages(pages)
	local layoutChapters, overrides, terms = GetLayoutChapters(), GetChapterOverrides(), GetSearchTerms()

	for _, page in ipairs(pages) do
		local titleKey = FindTextKey(GetPageKeys(page, "_TITLE")) or page.name or page.pageID
		local rows = page.tableName and GameInfo[page.tableName]

		page.title = SentientSystems_LookupText(titleKey)
		page.row = rows and rows[page.pageID]
		page.chapters = GetRulesChapters(page, layoutChapters, overrides)
		page.text = GetPageText(page.row, page.chapters)
		page.terms = terms[PageKey(page.sectionID, page.pageID)] or {}
	end
end

function SentientSystems_GetCivilopedia()
	if civilopedia == nil then
		local sections, byID, hidden = GetSections()
		local pages = GetPages(byID, hidden)
		local groups = GetPageGroups(byID, hidden)
		local byKey = {}

		FillPages(pages)

		for _, page in ipairs(pages) do
			byKey[PageKey(page.sectionID, page.pageID)] = page
			page.group = page.groupID and groups[GroupKey(page.sectionID, page.groupID)]
		end

		civilopedia = { sections = sections, pages = pages, byKey = byKey }
	end

	return civilopedia
end

function SentientSystems_GetCivilopediaPage(sectionID, pageID)
	return SentientSystems_GetCivilopedia().byKey[PageKey(sectionID, pageID)]
end
