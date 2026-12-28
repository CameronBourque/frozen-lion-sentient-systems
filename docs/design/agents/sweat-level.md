# Sweat level

Sweat level sets how hard an agent pushes toward victory. It is a mindset in the prompt and the knowledge files, and it does not choose the model. Each **Agent** slot has its own level, so one game can mix levels.

| Level | How the agent plays |
| --- | --- |
| No sweat | Plays on whims. Builds what sounds good, pursues several victories loosely, ignores whether a choice is optimal, and uses no exploits |
| Balanced | Keeps pace with the leaders. Watches the scoreboard and catches up when it falls behind, but does not race to the front |
| Super sweat | Uses every advantage. Picks the best strategy for its position, pushes one victory hard, and takes any edge the rules allow |

These descriptions are a starting point. Tuning comes from logs, decision records, and playtests. The numbers that tell whether an agent plays at its level are the [targets](../evaluation/measures.md#targets). No sweat is the hardest level to get right, because models default to reasonable play.

The level files live in `sweat/`. See [knowledge-files.md](../knowledge-files.md).

## AI difficulty

Difficulty sets the native AI's bonuses, and an agent has a sweat level in its place. The [lobby](slot-type/agent-option.md) will give each AI seat a difficulty of its own, as the game's multiplayer staging room does. You and the agents stay on Prince.

A hosted game [doesn't offer the base **Difficulty** setting](../../findings/lua/front-end/game-setup.md#what-we-know-now), which sets one difficulty for the whole game.

## Decisions

| Decision | Reason |
| --- | --- |
| Sweat level is a mindset, not a model choice | It describes how competitively an agent plays |
| Sweat level per agent, separate from difficulty | Agents in one game can play at different levels |
| A difficulty for each AI seat, not one for the game | The game's multiplayer setup works this way, and one game can mix weak and strong AIs |
