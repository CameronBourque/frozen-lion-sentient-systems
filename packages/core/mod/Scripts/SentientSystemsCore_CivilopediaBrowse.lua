-- Browse, as CacheData_SortData: docs/design/core/mod/civilopedia.md

include("SentientSystemsCore_Common")
SentientSystems_Include("SentientSystemsCore_Json")
SentientSystems_Include("SentientSystemsCore_Civilopedia")

-- As SortNumberOrNil.
local function IsBeforeOrNil(a, b)
	if a == nil or b == nil then
		return a == nil and b ~= nil
	end

	return a < b
end

-- As SortPages and SortPageGroups.
local function IsPageBefore(a, b)
	if a.groupID ~= b.groupID then
		local groupA, groupB = a.group or {}, b.group or {}

		if a.group == nil or b.group == nil then
			return a.group == nil
		elseif groupA.sortIndex ~= groupB.sortIndex then
			return IsBeforeOrNil(groupA.sortIndex, groupB.sortIndex)
		elseif groupA.title ~= groupB.title then
			return groupA.title < groupB.title
		end

		return a.groupID < b.groupID
	elseif a.sortIndex ~= b.sortIndex then
		return IsBeforeOrNil(a.sortIndex, b.sortIndex)
	end

	return a.title < b.title
end

local function FindSection(sectionID)
	for _, section in ipairs(SentientSystems_GetCivilopedia().sections) do
		if section.sectionID:upper() == sectionID:upper() then
			return section
		end
	end
end

local function ListSectionIDs(sections)
	local ids = {}

	for i, section in ipairs(sections) do
		ids[i] = section.sectionID
	end

	return table.concat(ids, ", ")
end

local function GetSortedSections()
	local sections = {}

	for i, section in ipairs(SentientSystems_GetCivilopedia().sections) do
		sections[i] = section
	end

	table.sort(sections, function(a, b)
		return IsBeforeOrNil(a.sortIndex, b.sortIndex)
	end)

	return sections
end

function SentientSystems_LookupSections()
	local counts = {}

	for _, page in ipairs(SentientSystems_GetCivilopedia().pages) do
		counts[page.sectionID] = (counts[page.sectionID] or 0) + 1
	end

	local sections = {}

	for i, section in ipairs(GetSortedSections()) do
		sections[i] = { sectionID = section.sectionID, title = section.title, pageCount = counts[section.sectionID] or 0 }
	end

	return SentientSystems_EncodeJson({ sections = sections })
end

function SentientSystems_LookupSection(sectionID)
	local section = FindSection(tostring(sectionID or ""))

	if section == nil then
		return SentientSystems_EncodeJson({ error = "No section has the ID " .. tostring(sectionID) .. ". Give one of: " .. ListSectionIDs(GetSortedSections()) .. "." })
	end

	local pages = {}

	for _, page in ipairs(SentientSystems_GetCivilopedia().pages) do
		if page.sectionID == section.sectionID then
			pages[#pages + 1] = page
		end
	end

	table.sort(pages, IsPageBefore)

	local groups, previous = {}, nil

	for i, page in ipairs(pages) do
		if i == 1 or page.groupID ~= previous.groupID then
			groups[#groups + 1] = { title = page.group and page.group.title, pages = {} }
		end

		local list = groups[#groups].pages

		list[#list + 1] = { pageID = page.pageID, title = page.title }
		previous = page
	end

	return SentientSystems_EncodeJson({ sectionID = section.sectionID, title = section.title, groups = groups })
end
