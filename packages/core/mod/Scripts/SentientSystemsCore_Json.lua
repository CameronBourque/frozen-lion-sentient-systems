-- JSON and the stash: docs/design/core/mod/json.md

include("SentientSystemsCore_Common")

-- Output over about 2 MiB gets no reply: docs/findings/tuner/printing.md
local PIECE_BYTES = 1000000

local stash = nil

-- Numbers from -2^53 to 2^53 are whole numbers a double holds exactly.
local MAX_EXACT = 2 ^ 53

local ESCAPES = {
	["\""] = "\\\"",
	["\\"] = "\\\\",
	["\b"] = "\\b",
	["\f"] = "\\f",
	["\n"] = "\\n",
	["\r"] = "\\r",
	["\t"] = "\\t",
}

-- A raw % prints garbage or crashes: docs/findings/tuner/printing.md
local function EncodeString(text)
	return "\"" .. text:gsub("[" .. SENTIENTSYSTEMS_CHARS.control .. "\"\\%%]", function(char)
		return ESCAPES[char] or string.format("\\u%04x", char:byte())
	end) .. "\""
end

-- tostring would round IDs past 14 digits.
local function EncodeNumber(number)
	if number ~= number or number == math.huge or number == -math.huge then
		return "null"
	end

	if number == math.floor(number) and math.abs(number) <= MAX_EXACT then
		return string.format("%.0f", number)
	end

	return string.format("%.14g", number)
end

-- An empty table is a list.
local function ListLength(value)
	local count = 0

	for _ in pairs(value) do
		count = count + 1
	end

	for i = 1, count do
		if value[i] == nil then
			return nil
		end
	end

	return count
end

local Encode

-- inProgress catches a table that holds itself.
local function EncodeTable(value, path, parts, inProgress)
	if inProgress[value] then
		error("can't encode a table that holds itself, at " .. path, 0)
	end

	inProgress[value] = true

	local length = ListLength(value)

	if length ~= nil then
		parts[#parts + 1] = "["

		for i = 1, length do
			if i > 1 then
				parts[#parts + 1] = ","
			end

			Encode(value[i], path .. "[" .. i .. "]", parts, inProgress)
		end

		parts[#parts + 1] = "]"
	else
		-- Sorted keys give the same text for the same state.
		local entries = {}

		for key, item in pairs(value) do
			local keyType = type(key)

			if keyType ~= "string" and keyType ~= "number" then
				error("can't encode a " .. keyType .. " key, at " .. path, 0)
			end

			entries[#entries + 1] = { key = keyType == "number" and EncodeNumber(key) or key, item = item }
		end

		table.sort(entries, function(a, b)
			return a.key < b.key
		end)

		parts[#parts + 1] = "{"

		for i, entry in ipairs(entries) do
			if i > 1 then
				parts[#parts + 1] = ","
			end

			parts[#parts + 1] = EncodeString(entry.key) .. ":"
			Encode(entry.item, path .. "." .. entry.key, parts, inProgress)
		end

		parts[#parts + 1] = "}"
	end

	inProgress[value] = nil
end

-- Declared above EncodeTable, which calls it.
Encode = function(value, path, parts, inProgress)
	local valueType = type(value)

	if valueType == "table" then
		EncodeTable(value, path, parts, inProgress)
	elseif valueType == "string" then
		parts[#parts + 1] = EncodeString(value)
	elseif valueType == "number" then
		parts[#parts + 1] = EncodeNumber(value)
	elseif valueType == "boolean" then
		parts[#parts + 1] = tostring(value)
	elseif value == nil then
		parts[#parts + 1] = "null"
	else
		error("can't encode a " .. valueType .. ", at " .. path, 0)
	end
end

function SentientSystems_EncodeJson(value)
	local parts = {}

	Encode(value, "value", parts, {})

	return table.concat(parts)
end

local function IsContinuationByte(byte)
	return byte ~= nil and byte >= 0x80 and byte <= 0xBF
end

function SentientSystems_CutText(text, bytes, start)
	start = start or 1

	local limit = math.min(start + bytes - 1, #text)
	local finish = limit

	while finish >= start and IsContinuationByte(text:byte(finish + 1)) do
		finish = finish - 1
	end

	if finish < start and IsContinuationByte(text:byte(start)) then
		finish = limit
	end

	return text:sub(start, finish)
end

-- The bridge decodes each print on its own, so never split a character.
local function Split(text)
	local pieces = {}
	local start = 1

	repeat
		local piece = SentientSystems_CutText(text, PIECE_BYTES, start)

		pieces[#pieces + 1] = piece
		start = start + #piece
	until start > #text

	return pieces
end

function SentientSystems_Stash(text)
	stash = Split(text)
	print(#stash)

	return #stash
end

function SentientSystems_PrintPiece(index)
	local piece = stash and stash[index]

	if piece == nil then
		error("no stashed piece " .. tostring(index), 0)
	end

	print(piece)

	if index == #stash then
		stash = nil
	end
end
