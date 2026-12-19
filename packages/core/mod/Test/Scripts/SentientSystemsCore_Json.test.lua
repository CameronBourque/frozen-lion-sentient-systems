local Game = require("Game")

local env

before_each(function()
	env = Game.new()
	Game.run(env, "Scripts/SentientSystemsCore_Json.lua")
end)

local function Encode(value)
	return env.SentientSystems_EncodeJson(value)
end

describe("SentientSystems_EncodeJson", function()
	it("encodes booleans and nil", function()
		assert.equal("true", Encode(true))
		assert.equal("false", Encode(false))
		assert.equal("null", Encode(nil))
	end)

	it("encodes whole numbers with every digit", function()
		assert.equal("3", Encode(3))
		assert.equal("-12", Encode(-12))
		assert.equal("65536", Encode(65536))
		assert.equal("9007199254740992", Encode(2 ^ 53))
	end)

	it("encodes other numbers with 14 significant digits", function()
		assert.equal("3.5", Encode(3.5))
		assert.equal("0.1", Encode(0.1))
		assert.equal("1e+20", Encode(1e20))
	end)

	it("encodes infinity and NaN as null", function()
		assert.equal("null", Encode(1 / 0))
		assert.equal("null", Encode(-1 / 0))
		assert.equal("null", Encode(0 / 0))
	end)

	it("quotes a string and escapes quotes, backslashes, and control characters", function()
		assert.equal("\"Aduatuca\"", Encode("Aduatuca"))
		assert.equal("\"say \\\"hi\\\" C:\\\\Mods\"", Encode("say \"hi\" C:\\Mods"))
		assert.equal("\"a\\nb\\rc\\td\\be\\ff\"", Encode("a\nb\rc\td\be\ff"))
		assert.equal("\"\\u0001\\u001f\\u007f\"", Encode("\1\31\127"))
	end)

	it("escapes the percent sign, which the game's log would read as a format code", function()
		assert.equal("\"+15\\u0025 increase, 30\\u0025 science, \\u0025\\u0025\"", Encode("+15% increase, 30% science, %%"))
	end)

	it("passes UTF-8 text through", function()
		assert.equal("\"Kraków\"", Encode("Kraków"))
	end)

	-- Each byte ends a character such as ā or í: docs/findings/lua/patterns.md
	it("passes UTF-8 text through whose bytes the game's locale calls control characters", function()
		assert.equal("\"Kamāl ud-Dīn Behzād, Bogotá\"", Encode("Kamāl ud-Dīn Behzād, Bogotá"))
		assert.equal("\"\129\141\143\144\157\173\"", Encode("\129\141\143\144\157\173"))
	end)

	it("escapes byte 0", function()
		assert.equal("\"a\\u0000b\"", Encode("a\0b"))
	end)

	it("encodes a table with keys 1 to n as a list", function()
		assert.equal("[1,\"two\",true]", Encode({ 1, "two", true }))
	end)

	it("encodes an empty table as an empty list", function()
		assert.equal("[]", Encode({}))
	end)

	it("encodes other tables as objects, with sorted keys", function()
		assert.equal("{\"id\":65536,\"name\":\"Aduatuca\",\"x\":42}", Encode({ x = 42, name = "Aduatuca", id = 65536 }))
	end)

	it("encodes a table with a hole as an object with number keys", function()
		assert.equal("{\"1\":\"a\",\"3\":\"c\"}", Encode({ [1] = "a", [3] = "c" }))
	end)

	it("encodes a list with a string key as an object", function()
		assert.equal("{\"1\":\"a\",\"n\":1}", Encode({ "a", n = 1 }))
	end)

	it("writes number keys as text and sorts them as text", function()
		assert.equal("{\"131073\":true,\"65536\":false}", Encode({ [65536] = false, [131073] = true }))
	end)

	it("encodes nested lists and objects", function()
		local state = {
			cities = { { id = 65536, districts = { "DISTRICT_CITY_CENTER" } } },
			units = {},
		}

		assert.equal("{\"cities\":[{\"districts\":[\"DISTRICT_CITY_CENTER\"],\"id\":65536}],\"units\":[]}", Encode(state))
	end)

	it("encodes the same table twice when it doesn't hold itself", function()
		local shared = { 1 }

		assert.equal("[[1],[1]]", Encode({ shared, shared }))
	end)

	it("returns one line for text with newlines", function()
		assert.is_nil(Encode({ name = "line one\nline two" }):find("\n"))
	end)

	it("raises an error that names where a function is", function()
		assert.has_error(function()
			Encode({ cities = { { name = print } } })
		end, "can't encode a function, at value.cities[1].name")
	end)

	it("raises an error for a key that isn't a string or number", function()
		assert.has_error(function()
			Encode({ list = { [true] = 1 } })
		end, "can't encode a boolean key, at value.list")
	end)

	it("raises an error for a table that holds itself", function()
		local loop = {}

		loop.self = loop

		assert.has_error(function()
			Encode(loop)
		end, "can't encode a table that holds itself, at value.self")
	end)
end)

describe("SentientSystems_CutText", function()
	it("keeps text no longer than the bytes whole", function()
		assert.equal("Kraków", env.SentientSystems_CutText("Kraków", 7))
		assert.equal("Kraków", env.SentientSystems_CutText("Kraków", 10))
		assert.equal("", env.SentientSystems_CutText("", 5))
	end)

	it("cuts ASCII text at the bytes", function()
		assert.equal("Krak", env.SentientSystems_CutText("Krakow", 4))
	end)

	it("moves the cut back before a character that crosses it", function()
		-- "ó" is 2 bytes, at bytes 5 and 6.
		assert.equal("Krak", env.SentientSystems_CutText("Kraków", 5))
		-- "語" is 3 bytes, at bytes 1 to 3.
		assert.equal("", env.SentientSystems_CutText("語", 2))
	end)

	it("keeps a character that ends at the cut", function()
		assert.equal("Krakó", env.SentientSystems_CutText("Kraków", 6))
	end)

	it("cuts from a start inside the text", function()
		assert.equal("akó", env.SentientSystems_CutText("Kraków", 4, 3))
		assert.equal("ak", env.SentientSystems_CutText("Kraków", 3, 3))
		assert.equal("ów", env.SentientSystems_CutText("Kraków", 10, 5))
		assert.equal("", env.SentientSystems_CutText("Kraków", 5, 8))
	end)

	it("cuts at the bytes when the text from the start isn't UTF-8", function()
		assert.equal("\128\128", env.SentientSystems_CutText("\128\128\128", 2))
		assert.equal("\128", env.SentientSystems_CutText("a\128\128", 1, 2))
	end)
end)

local function StashAndRead(text)
	local count = env.SentientSystems_Stash(text)
	local pieces = {}

	for i = 1, count do
		env.printed = {}
		env.SentientSystems_PrintPiece(i)
		pieces[i] = env.printed[1]
	end

	return count, pieces
end

describe("SentientSystems_Stash", function()
	it("prints and returns how many pieces it keeps", function()
		assert.equal(1, env.SentientSystems_Stash("{\"cities\":[]}"))
		assert.same({ "1" }, env.printed)
	end)

	it("keeps text shorter than one piece as one piece", function()
		local count, pieces = StashAndRead("{\"cities\":[]}")

		assert.equal(1, count)
		assert.same({ "{\"cities\":[]}" }, pieces)
	end)

	it("keeps empty text as one empty piece", function()
		local count, pieces = StashAndRead("")

		assert.equal(1, count)
		assert.same({ "" }, pieces)
	end)

	it("keeps exactly one piece as one piece", function()
		local text = string.rep("a", 1000000)
		local count, pieces = StashAndRead(text)

		assert.equal(1, count)
		assert.equal(text, pieces[1])
	end)

	it("keeps longer text in pieces of 1,000,000 bytes that join to the text", function()
		local text = string.rep("a", 1000000) .. string.rep("b", 1000000) .. string.rep("c", 500000)
		local count, pieces = StashAndRead(text)

		assert.equal(3, count)
		assert.equal(1000000, #pieces[1])
		assert.equal(1000000, #pieces[2])
		assert.equal(500000, #pieces[3])
		assert.equal(text, table.concat(pieces))
	end)

	it("never ends a piece inside a UTF-8 character", function()
		-- "é", bytes 195 and 169, falls at bytes 1,000,000 and 1,000,001.
		local count, pieces = StashAndRead(string.rep("a", 999999) .. "é" .. "b")

		assert.equal(2, count)
		assert.equal(999999, #pieces[1])
		assert.equal("éb", pieces[2])
	end)

	it("keeps a UTF-8 character that ends at the cut in the piece", function()
		-- "é" is at bytes 999,999 and 1,000,000, so the cut doesn't move.
		local count, pieces = StashAndRead(string.rep("a", 999998) .. "é" .. "b")

		assert.equal(2, count)
		assert.equal(1000000, #pieces[1])
		assert.equal("b", pieces[2])
	end)

	it("keeps full pieces of text that isn't UTF-8", function()
		local text = string.rep("\128", 1500000)
		local count, pieces = StashAndRead(text)

		assert.equal(2, count)
		assert.equal(1000000, #pieces[1])
		assert.equal(text, table.concat(pieces))
	end)

	it("replaces an earlier stash", function()
		env.SentientSystems_Stash(string.rep("a", 1500000))
		env.SentientSystems_Stash("new")
		env.printed = {}
		env.SentientSystems_PrintPiece(1)

		assert.same({ "new" }, env.printed)
	end)
end)

describe("SentientSystems_PrintPiece", function()
	it("prints a piece again before the last one, so the bridge can retry", function()
		env.SentientSystems_Stash(string.rep("a", 1000000) .. "b")
		env.printed = {}
		env.SentientSystems_PrintPiece(1)
		env.SentientSystems_PrintPiece(1)
		env.SentientSystems_PrintPiece(2)

		assert.same({ string.rep("a", 1000000), string.rep("a", 1000000), "b" }, env.printed)
	end)

	it("clears the stash after the last piece", function()
		env.SentientSystems_Stash("only")
		env.SentientSystems_PrintPiece(1)

		assert.has_error(function()
			env.SentientSystems_PrintPiece(1)
		end, "no stashed piece 1")
	end)

	it("raises an error for a piece past the end", function()
		env.SentientSystems_Stash("only")

		assert.has_error(function()
			env.SentientSystems_PrintPiece(2)
		end, "no stashed piece 2")
	end)

	it("raises an error with no stash", function()
		assert.has_error(function()
			env.SentientSystems_PrintPiece(1)
		end, "no stashed piece 1")
	end)
end)
