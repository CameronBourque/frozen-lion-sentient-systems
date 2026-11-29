// The victory progress in each player's metrics, from
// mod/Scripts/Metrics/SentientSystemsCore_MetricsVictories.lua. Each count sits
// beside the number that the victory needs.

import { z } from "zod";

const PROGRESS = z.number().describe("Game.GetVictoryProgressForTeam, from 0 to 1, rounded to a thousandth.");

export const VICTORY_METRICS = z.object({
	science: z.object({
		progress: PROGRESS,
		stages: z.object({ done: z.number(), needed: z.number() }).describe("The space race stages, 3 in the base game and 4 with Gathering Storm."),
		lightYears: z.object({ current: z.number(), needed: z.number() }).optional().describe(
			"The exoplanet expedition's light years, rounded to a tenth. Left out without Gathering Storm.",
		),
	}).optional(),
	culture: z.object({
		progress: PROGRESS,
		tourists: z.object({
			visiting: z.number().describe("The visiting tourists, which win once they reach the number needed."),
			needed: z.number().describe("One more than the most domestic tourists of any player on another team."),
			domestic: z.number().describe("The player's domestic tourists, which raise every rival's number needed."),
		}),
	}).optional(),
	domination: z.object({
		progress: PROGRESS,
		capitals: z.object({ captured: z.number(), needed: z.number() }).describe(
			"The other major players' original capitals that the player holds, out of all of them in the game.",
		),
		rivalsHoldingCapital: z.number().describe("The other major players that still hold their own original capital. The victory comes at 0."),
		hasOriginalCapital: z.boolean(),
	}).optional(),
	religion: z.object({
		progress: PROGRESS,
		civs: z.object({ converted: z.number(), needed: z.number() }).describe(
			"The living major players that follow the player's religion in most of their cities, out of all of them. 0 converted without a religion.",
		),
	}).optional(),
	diplomatic: z.object({
		progress: PROGRESS,
		points: z.object({ current: z.number(), needed: z.number() }),
	}).optional().describe("Left out without Gathering Storm."),
}).optional().describe("Each victory is left out when it is off or the player can't win it, and the whole field when none is left.");
