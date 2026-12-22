// Reference bots and the bot interface.
//
// A bot is a plain object { id, name, tagline, bid } where
// bid(visibleState) returns an integer bid or null to pass.
// visibleState = { seed, playing, seat, orderIndex, ordersLeft,
// size, ceiling, cost, capacityLeft, random01 } — only what the
// brief lets a bot see: the order, the ceiling, its own capacity.
// Every bot here is deterministic: Zufall-fix draws from the seeded
// random01, never Math.random, so replays stay exact.

export function defineBot(id, name, tagline, bid) {
  return { id, name, tagline, bid };
}

// Can this bot validly bid at all? Capacity must cover the order
// and the ceiling must leave room for a bid above cost.
const fits = (s) => s.capacityLeft >= s.size && s.ceiling > s.cost;

// Keep a wanted bid inside the valid window (cost, ceiling].
const clampBid = (s, v) =>
  Math.max(s.cost + 1, Math.min(s.ceiling, Math.round(v)));

// Sprint: bid cost+1 on everything it can carry. Wins volume,
// earns a single point per win, burns capacity early.
export const sprintBot = defineBot(
  'sprint',
  'Sprint',
  'bids cost+1, wins volume',
  (s) => (fits(s) ? s.cost + 1 : null),
);

// Marge: only orders with real headroom, bid near the ceiling.
// Passes thin orders and lets volume bots starve themselves.
export const margeBot = defineBot(
  'marge',
  'Marge',
  'bids for margin, passes thin orders',
  (s) => {
    if (!fits(s) || s.ceiling - s.cost < 5) return null;
    return clampBid(s, s.ceiling - 1);
  },
);

// Taktik v1: the fixed baseline — always cost+3 when it fits.
export const taktikV1Bot = defineBot(
  'taktik-v1',
  'Taktik v1',
  'fixed cost+3',
  (s) => (fits(s) ? clampBid(s, s.cost + 3) : null),
);

// Taktik v2: adapts the margin to capacity per remaining order.
// Scarce capacity is hoarded behind a fat margin; late in the
// playing, leftover capacity is spent at cost+1 rather than lost.
// The Versions screen runs v1 vs v2 on identical tasks.
export const taktikV2Bot = defineBot(
  'taktik-v2',
  'Taktik v2',
  'adapts to capacity & orders left',
  (s) => {
    if (!fits(s)) return null;
    const scarcity = s.capacityLeft / Math.max(1, s.ordersLeft);
    const headroom = s.ceiling - s.cost;
    let margin = scarcity < 0.55 ? 5 : scarcity < 0.9 ? 3 : 1;
    if (s.ordersLeft <= 4 && s.capacityLeft >= s.size) margin = 1;
    if (headroom <= 2) return s.cost + 1;
    return clampBid(s, s.cost + Math.min(margin, headroom));
  },
);

// Zufall-fix: seeded pseudo-random bid inside the valid window.
// Same seed, same bids — random-looking, fully replayable.
export const zufallFixBot = defineBot(
  'zufall-fix',
  'Zufall-fix',
  'seeded pseudo-random bid',
  (s) => {
    if (!fits(s)) return null;
    return clampBid(
      s,
      s.cost + 1 + Math.floor(s.random01 * (s.ceiling - s.cost)),
    );
  },
);

// Sparsam: only small orders with fat headroom, at cost+5.
// Capacity lasts all 30 orders; it wins rarely and earns well.
export const sparsamBot = defineBot(
  'sparsam',
  'Sparsam',
  'only small, fat orders',
  (s) => {
    if (!fits(s) || s.size > 3 || s.ceiling - s.cost < 6) return null;
    return clampBid(s, s.cost + 5);
  },
);

export const REFERENCE_BOTS = [
  sprintBot,
  margeBot,
  taktikV2Bot,
  zufallFixBot,
  sparsamBot,
  taktikV1Bot,
];

export const botById = (id) =>
  REFERENCE_BOTS.find((b) => b.id === id) || sprintBot;
