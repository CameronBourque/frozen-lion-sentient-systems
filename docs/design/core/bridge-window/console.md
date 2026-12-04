# Console

How the console drives the same control layer as the window: its status line, its keys, and its **Limits** menu. Part of the [bridge window](README.md).

## Status line and keys

The console runs the same [control layer](control.md), so it does what the window does. When the bridge starts in a terminal, it runs the picker and then shows a status line and the keys:

```
Sentient Systems   claude-opus-5-5   running   turn 42   3 of 10 turns left
Run spend: 41,200 tokens, $0.38 of $5.00

[s] Start   [x] Stop   [l] Limits   [q] Quit
```

- `s` starts or resumes a [run](runs.md),
- `x` stops the run and keeps the bridge open,
- `l` opens the **Limits** menu,
- `q` stops the run and exits.

Ctrl+C keeps its meaning. One press stops the run and exits, and a second exits at once.

## Limits menu

The **Limits** menu is an `askMenu` with one row for each limit in [limits.md](limits.md), with its value, and **Back**:

```
Limits
> Stop after turns    10 (set for this session)
  Tokens per turn     no limit
  Tokens per run      2,000,000
  Cost per turn       no limit
  Cost per run        $5.00
  Back
```

Choosing a row asks for its value, with the unit and the current value, such as "Cost per run in US dollars, blank for no limit". A row with an override also offers **Use config value**. A bad value warns and asks again. Esc or **Back** goes back to the status line.

## Without a terminal

Without a terminal, or with `--turns`, the bridge starts a run at once and exits when the run stops, as it does today. Scripts and live tests depend on that exit.

## Decisions

| Decision | Reason |
| --- | --- |
| One key for each action, and one menu for every limit | The actions fit on one line of keys. The limits grow with the config file, so a menu lists them without a new key for each |
| Without a terminal or with `--turns`, a stopped run still exits the bridge | Live tests and scripts wait for the exit, and nobody is there to press **Start** |
