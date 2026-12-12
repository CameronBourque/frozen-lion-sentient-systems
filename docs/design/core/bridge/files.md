# Files

How the bridge handles files themselves, apart from what each file holds. The code is in `packages/core/bridge/src/files/`.

## Parts

- **YAML.** `parseYaml` in `yaml.ts` parses the text of the [config file](settings.md) and the test presets, and checks it with a zod schema. Each error names the field it is about.
- **Whole-file writes.** `replaceFile` in `replace-file.ts` replaces a whole file. It writes `<file>.tmp` beside it, then renames that over the old file. It makes the folder if it is missing, and takes a mode for the new file's permissions.

  A failed write throws and keeps the old file. A failed rename removes the temporary file and throws too.

## Decisions

| Decision | Reason |
| --- | --- |
| Code about files themselves lives in `src/files/`, and code that owns a file's content stays with its topic | The memory store, the config, the log, and the sign-in each own their files. A helper they share has one home that none of them owns |
| A write that replaces a whole file goes through `replaceFile` | A rename replaces the file in one step, so a crash during the write leaves the old file whole |
| A failed rename throws, with no retry | A rename over a file that Windows holds open fails. Each caller already falls back when a write fails, and a retry in synchronous code would need a blocking wait |
