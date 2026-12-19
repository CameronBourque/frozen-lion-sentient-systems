# Tuner client

How the bridge talks to the game: the FireTuner client, its layers, and the state list it keeps. Part of the [bridge](README.md).

The client connects first, before the setup, to the FireTuner socket, which the game opens when `EnableTuner` is `1` in `AppOptions.txt`. It runs Lua and reads console output. The protocol has no official documentation. The community reverse-engineered it, and phase 0 confirmed it.

See [findings/tuner/protocol.md](../../../findings/tuner/protocol.md) and [findings/tuner/commands.md](../../../findings/tuner/commands.md). The client's layers are in `src/tuner/`. `framing.ts` turns bytes into frames. `connection.ts` holds the socket and reconnects with backoff. `client.ts` does the handshake, finds Lua states by name, and runs Lua.

The rest of the bridge reaches the tuner client through the [game client](game-client.md).

It sends one request at a time, and wraps each command in the marker wrapper from `wrapper.ts`. Only lines between a command's markers, from the command's own state, are its result. Every other print goes out as an `output` event.

The command's Lua sits on lines of its own inside the wrapper, so a `--` comment at its end can't hide the closing `end`. A `pcall` keeps a runtime error from skipping the end marker.

In a UI state, the wrapper also checks `ContextPtr:GetID()` against the state's name, and the end marker names the real state when they differ. Main State and gameplay states have no `ContextPtr`, so they skip the check.

## State list

The client keeps the state list for each connection. A load resets the socket, which clears the list, and `GAME_READY` clears it for a load that keeps the socket.

The reset comes a few milliseconds after `GAME_READY`, so a list request sent then would be cut off, and the next command lists the states instead.

A quit to the main menu keeps the socket open, so the client lists the states again after `ERR:Invalid Lua State` or a `ContextPtr:GetID()` mismatch.

## Decisions

| Decision | Reason |
| --- | --- |
| The tuner client has a framing layer, a connection layer, and a client layer | Each layer is tested on its own. Framing does no input or output, and the connection knows framing but not the protocol |
| The frame decoder keeps reads apart until a frame is whole, then joins its bytes once | A 1,000,000-byte stash piece arrives in 16 reads, as [findings/tuner/printing.md](../../../findings/tuner/printing.md) says. Joining each read to the bytes held copied about 8 MB and took about 4 ms a piece |
| Each command runs inside the marker wrapper | Replies carry no request ID, and an unprompted print looks the same as a command's output. The markers tie each line to its command. The wrapper is one expression, so it runs whichever way the game runs a command |
| One request at a time, through one queue | Replies carry no request ID. A round trip takes 18 to 54 ms, which is small next to a model call |
| A request waits for its reply only after its frame goes out | A reply goes to the first waiting request with its tag, so a request that never went out would take the reply of the one after it |
| A request queued behind a drop fails, and doesn't wait for the reconnect | A queued command holds a state index from the old connection, which may point at another state after a load |
| A request that times out keeps the socket open, and its late reply is dropped | Replies always come back in order. A load holds every reply for about a minute, so dropping the socket on each timeout would reconnect over and over |
| The client keeps the state list per connection, drops it on a load or an exit, and lists the states again after `ERR:Invalid Lua State` or a `ContextPtr:GetID()` mismatch | A load or a quit to the main menu can leave the list stale. Each step catches one case, as the [state list](#state-list) says |
| Reconnect with backoff, from 500 ms up to 10 s | The game may not be running yet. After a crash it listens again under a new process, and the bridge should find it without a restart |
