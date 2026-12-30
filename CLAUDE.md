# Ahoy

Hex board game on a cold northern sea, 1910s. Solo against bots or with friends over a four digit code. WebGPU, built on papit. Inspired by the board game Fyr (Ninja Print): own names, art and text, never copy theirs.

## Start here
- `.claude/plan.md`: the rules of the game, tasks, what's next.
- Papit is at `~/Developer/projects/papit`, read its `.claude/CATALOG.md`. A bug there gets reported to the owner, not patched from here.

## Packages
- `foundations/rules`: the whole game as data. `play(state, action)` gives events. No DOM, deterministic, tested.
- `foundations/stage`: WebGPU drawing. `models`: meshes in code. `sound`: synth and music. `net`: rooms. `look`: colours and fonts.
- `atoms` → `molecules` → `pages`: UI. Each has `views/` so it can be seen alone.
- `game`: puts it together. `director` turns events into animation.

## How we work
- New package: `npm run create -- --package=<type> --name=<name> --destination=packages/<layer> --agree --no`.
- The host runs `play`, everyone gets the new state and its events. Rules change only in `rules`.
- Commit locally when a piece is done, never push unless asked.
