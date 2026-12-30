// Action specs: docs/design/core/mod/actions/README.md#specs

import type { ActionSpec } from "./actions.js";
import { cityAttack, decideCity, purchase, purchaseTile, setProduction, siloStrike } from "./cities.js";
import { proposeInCongress, voteInCongress } from "./congress.js";
import { declareWar, denounce, proposePeace, respondToDeal, respondToSession, sendEnvoys } from "./diplomacy.js";
import { chooseDedications } from "./era.js";
import { chooseEscapeRoute, spyMission, spyTravel } from "./espionage.js";
import { setGovernment, setPolicies, unlockPolicies } from "./government.js";
import { appointGovernor, assignGovernor, promoteGovernor } from "./governors.js";
import { chooseArtifact, moveGreatWork, recruitGreatPerson } from "./great-people.js";
import { addBelief, foundPantheon, foundReligion } from "./religion.js";
import { setCivic, setResearch } from "./research.js";
import { endTurn } from "./turn.js";
import { moveUnit, startTradeRoute, unitAction } from "./units.js";

// The tools list them in this order.
export const ACTION_SPECS: ActionSpec[] = [
	moveUnit,
	unitAction,
	startTradeRoute,
	setProduction,
	purchase,
	purchaseTile,
	cityAttack,
	siloStrike,
	decideCity,
	setResearch,
	setCivic,
	setPolicies,
	unlockPolicies,
	setGovernment,
	chooseDedications,
	foundPantheon,
	foundReligion,
	addBelief,
	appointGovernor,
	promoteGovernor,
	assignGovernor,
	recruitGreatPerson,
	moveGreatWork,
	chooseArtifact,
	sendEnvoys,
	respondToDeal,
	respondToSession,
	declareWar,
	denounce,
	proposePeace,
	spyMission,
	spyTravel,
	chooseEscapeRoute,
	voteInCongress,
	proposeInCongress,
	endTurn,
];
