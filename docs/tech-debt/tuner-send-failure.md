# Tuner request left waiting after a failed send

A command that the tuner client sends while the socket is closed stays in the client's waiting list, so after the next connect every command takes the reply of the one before it and times out.

This debt blocks no phase or step. Fix it first, because it stops a run after any game crash or restart that comes while two commands wait.

## Now

- `request` in `packages/core/bridge/src/tuner/client.ts` pushes the request to `pending`, then calls `this.connection.send`. `receive` gives each reply frame to the first request in `pending` with the same tag.
- `send` in `packages/core/bridge/src/tuner/connection.ts` throws `Not connected to the tuner` while no socket is open. The throw rejects the request's promise, but the request stays in `pending`.
- `drop` clears `pending` when the socket closes. A command that waits in the queue behind the dropped one sends after the clear, so its entry stays until the next disconnect.
- After the reconnect, that entry takes the next command's reply. The next command times out and stays in `pending` too, so each later command takes the reply of the one before it.
- On 2026-12-16, a scratch test against `FakeGame` sent two commands, dropped the client, and ran two more after the reconnect. The first two failed with `Disconnected from the tuner` and `Not connected to the tuner`. Both later commands failed with `TunerTimeoutError`.
- The agents call tools in parallel, so two commands often wait at once. A turn whose commands time out stops the run, as [design/agents/turn-loop/stopping.md](../design/agents/turn-loop/stopping.md) says.

## Proposal

In `request`, call `this.connection.send(tag, [text])` before the timer starts and before the push to `pending`. A send that throws then leaves nothing behind. A reply can't come before the push, because the socket's data events come after the current call returns.

Add a test to `packages/core/bridge/test/tuner/client.test.ts` that drops the client while two commands wait, then checks that a command after the reconnect gets its own reply.

## Questions

- Does any other path add to `pending` without a send that can throw? The handshake calls `request` from the `connected` event, so its socket is open.

## Done when

A command that waits behind a dropped one leaves no entry in `pending`, and the test above passes.
