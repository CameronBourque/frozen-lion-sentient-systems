-- Turn style: docs/design/agents/slot-type/game-modes.md

UPDATE TurnPhases SET TurnMode = 'TURNMODE_SEQUENTIAL' WHERE TurnPhaseType <> 'TURNPHASE_TWOPHASE';
