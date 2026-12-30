# Great Wall that shows through your fog

When an agent plays China, its Great Wall shows through your fog of war at its switch, and a piece on land you haven't explored can stay after the round.

This debt blocks no phase or step. Only the look of the map is wrong, and only in a game with an agent as China.

## Now

- Each switch changes the view twice in one frame, and the game's renderer then [gets the wall wrong](../findings/tuner/great-wall.md#what-we-know-now).
- A second pair of changes each round can land the wall right, so that it only flickers. The mod doesn't make one, because a late game [crashed with it](../findings/tuner/great-wall.md#the-crash), once.

## Proposal

Find out whether the second pair caused the crash. Play the same late rounds with it and without it, and write each step to a file, so that a crash doesn't lose the order.

- **If it didn't,** make the pair after your seat comes back, and only when the agent and you see a wall tile differently. Then measure what it adds to a late round.
- **If it did,** try the pair later, such as when your next turn starts. Keep the gap if that crashes too.

## Questions

The open ones are in [great-wall.md](../findings/tuner/great-wall.md#questions).

## Done when

In 15 late rounds with an agent as China, the wall ends each round as your fog should show it, and the game doesn't crash. Or a finding shows that no safe call does it.
