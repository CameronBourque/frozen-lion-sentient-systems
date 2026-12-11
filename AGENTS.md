# Frozen Lion's Sentient Systems

LLM agents that play Civilization VI as full players, through a core mod and an external TypeScript bridge that talks to the game over FireTuner.

## Docs

Start at [docs/README.md](docs/README.md). It maps each folder to the questions it answers. Read the folder index, then open only the files you need. Don't load whole folders.

## Rules

Follow [docs/rules/](docs/rules/README.md): [docs](docs/rules/docs.md), [writing](docs/rules/writing.md), [code](docs/rules/code/README.md), [testing](docs/rules/testing.md), and [commits](docs/rules/commits.md).

## Checks

Before you open a pull request, run `npm run lint`, `npm run coverage`, and `npm run check-docs` from the repo root. [code/lint.md](docs/rules/code/lint.md), [testing.md](docs/rules/testing.md), and [docs.md](docs/rules/docs.md#automated-check) describe them.

If you changed the bridge window app, also run `npm run check --workspace packages/core/app`. [code/rust.md](docs/rules/code/rust.md) describes it.

## Layout

[docs/overview.md](docs/overview.md#parts) lists the packages and what each one holds.
