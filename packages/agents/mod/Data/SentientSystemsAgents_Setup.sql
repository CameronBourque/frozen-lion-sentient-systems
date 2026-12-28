-- Turn style setting: docs/design/agents/slot-type/game-modes.md

INSERT INTO DomainValues (Domain, Value, Name, Description, SortIndex) VALUES
	('SentientSystemsTurnStyles', 'TURNMODE_SIMULTANEOUS', 'LOC_TURNPHASE_SIMULTANEOUS', 'LOC_TURNPHASE_SIMULTANEOUS_DESC', 10),
	('SentientSystemsTurnStyles', 'TURNMODE_DYNAMIC', 'LOC_TURNPHASE_DYNAMIC', 'LOC_TURNPHASE_DYNAMIC_DESC', 20),
	('SentientSystemsTurnStyles', 'TURNMODE_SEQUENTIAL', 'LOC_NOTIFICATION_SEQUENTIAL_TURNS', 'Players take their turns one after another.', 30);

-- No game mode supports it, so only the lobby shows it and sets a value.
INSERT INTO Parameters (ParameterId, Name, Description, Domain, DefaultValue, ConfigurationGroup, ConfigurationId, GroupId, SupportsSinglePlayer, SupportsLANMultiplayer, SupportsInternetMultiplayer, SupportsHotSeat, SupportsPlayByCloud, SortIndex) VALUES
	('SentientSystemsTurnStyle', 'Turn Style', 'How people and agents take their turns. Several people on one computer always take sequential turns.', 'SentientSystemsTurnStyles', 'TURNMODE_SIMULTANEOUS', 'Game', 'SENTIENT_SYSTEMS_TURN_STYLE', 'GameOptions', 0, 0, 0, 0, 0, 40);
