# Frame decoder copies on each read

The tuner frame decoder joins each socket read to the bytes it holds, so a large frame is copied once for each read that carries part of it.

This debt blocks no phase or step. Pick it up if reading a stash piece shows up in a profile.

## Now

- `FrameDecoder.push` in `packages/core/bridge/src/tuner/framing.ts` runs `Buffer.concat([this.pending, chunk])` on each read. Its comment says the copy is fine for replies of a few KB.
- A stash piece is up to 1,000,000 bytes, as **Stash** in [design/core/mod/json.md](../design/core/mod/json.md#stash) says. In reads of 64 KB, one piece arrives in about 16 reads, and the decoder copies about 8 MB to build it.
- On 2026-10-24, each `SentientSystems_PrintPiece` command took 29 to 36 ms for a piece of up to 1,000,000 bytes, as [findings/tuner/printing.md](../findings/tuner/printing.md) records. How much of that time the copies take isn't measured.

## Proposal

Keep the reads in a list with their total length, and call `Buffer.concat` once, when the list holds a whole frame. The header check stays as it is, on the first 8 bytes.

## Questions

- Is the copy a measurable part of the 29 to 36 ms? If not, update the comment in `push` to name the stash pieces, and close this debt.

## Done when

`push` copies each byte of a frame once, and the tests in `packages/core/bridge/test/tuner/framing.test.ts` still pass for split, merged, and broken frames.
