// Reference bots + the bot interface: bid(visibleState) -> integer bid | null (pass).
// visibleState = {seed, playing, seat, orderIndex, ordersLeft, size, ceiling, cost, capacityLeft, random01}
export function defineBot(id, name, tagline, bid) { return { id, name, tagline, bid }; }
const fits = (s) => s.capacityLeft >= s.size && s.ceiling > s.cost;
const clampBid = (s, v) => Math.max(s.cost + 1, Math.min(s.ceiling, Math.round(v)));

export const sprintBot = defineBot('sprint', 'Sprint', 'bids cost+1, wins volume', (s) =>
  fits(s) ? s.cost + 1 : null);
export const margeBot = defineBot('marge', 'Marge', 'bids for margin, passes thin orders', (s) => {
  if (!fits(s) || s.ceiling - s.cost < 5) return null;
  return clampBid(s, s.ceiling - 1);
});
export const taktikV1Bot = defineBot('taktik-v1', 'Taktik v1', 'fixed cost+3', (s) =>
  fits(s) ? clampBid(s, s.cost + 3) : null);
export const taktikV2Bot = defineBot('taktik-v2', 'Taktik v2', 'adapts to capacity & orders left', (s) => {
  if (!fits(s)) return null;
  const scarcity = s.capacityLeft / Math.max(1, s.ordersLeft); // units per remaining order
  const headroom = s.ceiling - s.cost;
  let margin = scarcity < 0.55 ? 5 : scarcity < 0.9 ? 3 : 1;    // hoard capacity late
  if (s.ordersLeft <= 4 && s.capacityLeft >= s.size) margin = 1; // spend it or lose it
  if (headroom <= 2) return s.cost + 1;
  return clampBid(s, s.cost + Math.min(margin, headroom));
});
export const zufallFixBot = defineBot('zufall-fix', 'Zufall-fix', 'seeded pseudo-random bid', (s) => {
  if (!fits(s)) return null;
  return clampBid(s, s.cost + 1 + Math.floor(s.random01 * (s.ceiling - s.cost)));
});
export const sparsamBot = defineBot('sparsam', 'Sparsam', 'only small, fat orders', (s) => {
  if (!fits(s) || s.size > 3 || s.ceiling - s.cost < 6) return null;
  return clampBid(s, s.cost + 5);
});
export const REFERENCE_BOTS = [sprintBot, margeBot, taktikV2Bot, zufallFixBot, sparsamBot, taktikV1Bot];
export const botById = (id) => REFERENCE_BOTS.find((b) => b.id === id) || sprintBot;
