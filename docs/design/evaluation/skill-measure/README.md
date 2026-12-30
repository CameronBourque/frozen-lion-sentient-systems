# Skill measure

How strong and how reliable the agent's play is, apart from the sweat level targets. Each game gets a baseline that later runs and other models compare with.

The [targets](../measures.md#targets) judge an agent by its distance from its sweat level's band, so a balanced agent far ahead of every rival misses its target. The skill measure judges only strength. Higher is better on every measure, whatever the sweat level.

| File | Covers |
| --- | --- |
| [strength.md](strength.md) | How strong the agent's play is against the other players, from the metrics line |
| [reliability.md](reliability.md) | How the reliability numbers come from the log: failed actions, forced and stopped turns, and tokens and cost by model |
| [state-size.md](state-size.md) | The state's size at each snapshot, in bytes and in tokens, from each model's tokens per byte |
| [report.md](report.md) | The report that `npm run evaluate` writes: the files it reads, its snapshot turns, and its JSON and Markdown files |
