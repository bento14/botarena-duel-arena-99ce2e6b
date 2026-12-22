# BotArena — a replayable duel arena for autonomous bots

[![make.fun · u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/bento14/botarena-duel-arena-99ce2e6b/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/bento14/botarena-duel-arena-99ce2e6b/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b?utm_source=github&utm_medium=readme&utm_campaign=u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

Bounty: https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b

Two bot strategies duel over sealed-bid delivery orders. Watch a
duel live, replay a loss order by order from its seed, check the
round-robin leaderboard, and compare two versions of your bot on
identical tasks. Every screen is driven by the real duel engine —
no hard-coded results, no mock-ups.

## Open the app

No build step, no network. Serve the folder with any static
server and open `game/index.html`, or run `node serve.ts` and
open http://localhost:8080.

## The duel

- 30 delivery orders, each 1–5 capacity units, price ceiling
  8–28 points.
- Each bot starts each playing with 24 capacity units. Cost is
  3 points per unit.
- Both bots submit one hidden integer bid (or pass), seeing the
  order size, the ceiling and their own remaining capacity.
- A bid is valid only above cost, not above the ceiling, and
  only with enough capacity left.
- Lowest valid bid wins; equal bids go to Seat A (fixed
  priority, shown in the UI). Winner spends the capacity and
  earns bid − cost. No valid bid → the order goes to nobody.
- The same orders are played twice with seats swapped; the
  higher total wins, equal totals draw.
- Determinism: same seed + same bots = exactly the same duel
  log. The seed and a short log hash are shown large on the
  Arena and Replay screens, and re-verified on JSON import.

## Screens

1. **Arena** — pick bot X, bot Y and a seed; play, pause and
   step forward/back order by order, both bids, winner,
   capacity left and running score visible.
2. **Replay** — reopen any finished duel from its seed, step
   every order, and read why each order was won or lost.
3. **Leaderboard** — round-robin of all built-in bots, each
   pair in both seat orders, with wins/draws/losses, league
   points (3 per win, 1 per draw), average score and a
   head-to-head score-difference matrix.
4. **Versions** — Taktik v1 vs Taktik v2 against the same
   three opponents on the same seeds: score difference plus
   every order where the result changed.
5. **Developer** — the bot interface, plus JSON export and
   import of a full duel log (import re-computes and verifies
   the log hash before replaying it).

Built-in bots: Sprint (cost+1 volume), Marge (margin, passes
thin orders), Taktik v2 (adapts to capacity and orders left),
Zufall-fix (seeded pseudo-random), Sparsam (only small, fat
orders) and Taktik v1 (fixed cost+3, the version baseline).

## Add a bot

A bot is a JavaScript function receiving the visible state and
returning an integer bid or `null` to pass:

```js
export const myBot = {
  id: 'my-bot', name: 'MyBot',
  bid(state) {
    // state: { seed, playing, seat, orderIndex, ordersLeft,
    //          size, ceiling, cost, capacityLeft, random01 }
    if (state.capacityLeft < state.size) return null;
    return Math.min(state.ceiling, state.cost + 2);
  },
};
```

Add it to `REFERENCE_BOTS` in `game/src/reference-bots.js`; it
appears in the Arena, Leaderboard and Version screens. Keep it
deterministic (use `state.random01`, never `Math.random`) so
replays stay exact.

## Layout

- `game/` — the app as static files (`index.html` at its root,
  engine in `game/src/duel-engine.js`, bots in
  `game/src/reference-bots.js`, screens in `game/src/app.js`,
  leaderboard/versions in `game/src/leaderboard-and-versions.js`,
  log JSON in `game/src/duel-log-json.js`).
- `main.ts` — Node 22 entrypoint: copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with
  the vendored make.fun game library, unchanged.
- `screenshots/` — real captures of the running app: live duel,
  replay, leaderboard, version comparison.
- `serve.ts`, `shots.json` — local static server and the
  screenshot states it was captured from.

No libraries, no network requests, no accounts, no real money.
MIT licensed.
