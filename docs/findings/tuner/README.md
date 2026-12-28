# Tuner

How the bridge reaches the game: turning on the tuner, the wire protocol, how commands run, and what the tuner can do in hotseat and online games. See the [findings index](../README.md).

| File | Topic |
| --- | --- |
| [protocol.md](protocol.md) | FireTuner port, frame format, and message types |
| [commands.md](commands.md) | How the game runs commands, what replies carry, and output order |
| [printing.md](printing.md) | The size limit on a command's output, and how the game's log reads printed text |
| [setup.md](setup.md) | Turning on the tuner: the menu toggle, the SDK, and achievements |
| [human-seats.md](human-seats.md) | Whether an agent can play a second human seat, how its turn ends, and which requests act for it |
| [local-human-seats.md](local-human-seats.md) | Whether agents can play human seats in a single-player game that needs no connection |
| [turn-styles.md](turn-styles.md) | Which turn styles a hosted game and a local game run, and what a switch to a second person's seat shows |
| [turn-style-data.md](turn-style-data.md) | How the agent players mod sets the turn style in a hosted game and a local game, and what a local game still needs our DLL for |
| [agent-reads.md](agent-reads.md) | What the core mod reads for an agent in a human seat while you are the local player |
| [your-screen.md](your-screen.md) | What you see of an agent in a human seat while you are the local player |
| [your-screen-switch.md](your-screen-switch.md) | What your screen shows while the agents end their turns, and which fixes keep it yours |
| [local-screen.md](local-screen.md) | Whether the fixes keep your screen in a local game, and whether an agent's orders disturb your turn |
| [early-turn-end.md](early-turn-end.md) | What happens when you end your turn before an agent, or after it |
| [late-turn-ends.md](late-turn-ends.md) | How long the agents' turn ends pause a late game, and what can hold a round |
| [human-seat-saves.md](human-seat-saves.md) | How to load a game with agents in human seats, from the tuner and from the game's load screen, and how to make one from a single-player save |
| [shared-saves.md](shared-saves.md) | How one load menu can list both kinds of save, load a save as either kind, and keep online games apart |
| [autosaves.md](autosaves.md) | Whether the mod can keep the autosaves of online and local games in its own folders, and leave the player's other games alone |
| [hosted-game-search.md](hosted-game-search.md) | Whether someone else can find or join the game that you host, and what its server tells them |
| [offline-hosting.md](offline-hosting.md) | What still works for a game with agents in human seats when Steam or the network is offline |
| [multiplayer.md](multiplayer.md) | What the tuner and the core mod can do in hotseat and online games, and which way of hosting keeps the tuner open with two humans |
