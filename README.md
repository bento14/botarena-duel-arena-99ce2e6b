# BotArena — a replayable duel arena for autonomous bots

Two bot strategies duel over sealed-bid delivery orders. Watch a duel live,
replay a loss order by order from its seed, check the round-robin leaderboard,
and compare two versions of your bot on identical tasks.

## Open the app

No build step, no network. Serve the folder with any static server and open
`game/index.html`, or run `node serve.ts` and open http://localhost:8080.

## The duel

- 30 delivery orders, each 1–5 capacity units, price ceiling 8–28 points.
- Each bot starts each playing with 24 capacity units. Cost is 3 points/unit.
- Both bots submit one hidden integer bid (or pass) seeing the order size,
  the ceiling and their own remaining capacity.
- A bid is valid only above cost, not above the ceiling, with enough capacity.
- Lowest valid bid wins; equal bids go to Seat A (fixed priority, shown in UI).
- Winner spends the capacity and earns bid − cost. No valid bid → nobody.
- The same orders are played twice with seats swapped; higher total wins,
  equal totals draw. Same seed + same bots = exactly the same duel log
  (seed and log hash are shown on the Arena and Replay screens).

## Screens

1. **Arena** — pick bot X, bot Y and a seed; play/pause/step both ways.
2. **Replay** — reopen any duel from its seed, step every order, see why.
3. **Leaderboard** — round-robin of all built-in bots, both seat orders,
   W/D/L, league points (3/1) and average score.
4. **Versions** — Taktik v1 vs v2 against the same three opponents on the
   same seeds, with the orders where the result changed.
5. **Developer** — bot interface plus JSON export/import of a duel log
   (import re-computes and verifies the log hash).

Built-in bots: Sprint (cost+1 volume), Marge (margin), Taktik v2 (adaptive),
Zufall-fix (seeded pseudo-random), Sparsam (small fat orders), Taktik v1.

## Add a bot

A bot is a JavaScript function receiving the visible state and returning an
integer bid or `null` to pass:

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

Add it to `REFERENCE_BOTS` in `game/src/reference-bots.js`; it appears in the
Arena, Leaderboard and Version screens. Keep it deterministic (use
`state.random01`, never `Math.random`) so replays stay exact.

No libraries, no network requests, no accounts, no real money. MIT licensed.
