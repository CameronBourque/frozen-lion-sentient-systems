-- Names our DLL for the game: docs/design/agents/dll/loading.md#two-ways-in

CREATE TABLE IF NOT EXISTS SentientSystemsNextDll (DllPrefix TEXT, PackageId TEXT);

-- When the row is already ours, the saved one stays.
DELETE FROM SentientSystemsNextDll WHERE EXISTS (SELECT 1 FROM GameCores WHERE GameCore = 'Expansion2' AND DllPrefix <> 'GameCore_XP2_SentientSystems');
INSERT INTO SentientSystemsNextDll SELECT DllPrefix, PackageId FROM GameCores WHERE GameCore = 'Expansion2' AND DllPrefix <> 'GameCore_XP2_SentientSystems';

UPDATE GameCores SET DllPrefix = 'GameCore_XP2_SentientSystems', PackageId = 'A650D0FD-3418-4B54-8FC1-9B1DD42ECC89' WHERE GameCore = 'Expansion2';
