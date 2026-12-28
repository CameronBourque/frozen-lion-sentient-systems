-- Turn style: docs/design/agents/slot-type/game-modes.md

UPDATE TurnPhases SET TurnMode = 'TURNMODE_SIMULTANEOUS' WHERE TurnPhaseType <> 'TURNPHASE_TWOPHASE';
