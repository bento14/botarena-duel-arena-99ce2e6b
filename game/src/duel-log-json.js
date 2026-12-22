// Developer tools: JSON export / import of a full duel log, with hash verification.
import { hashDuelLog } from './duel-engine.js';

export function exportDuelLogJson(log) {
  return JSON.stringify(log, null, 1);
}
export function importDuelLogJson(text) {
  const log = JSON.parse(text);
  if (log.game !== 'BotArena' || !Array.isArray(log.playing1) || !Array.isArray(log.playing2))
    throw new Error('Not a BotArena duel log (need game, playing1, playing2).');
  if (log.playing1.length !== 30 || log.playing2.length !== 30)
    throw new Error('Duel log must hold 30 orders in each of the two playings.');
  const recomputed = hashDuelLog(log);
  return { log, hashOk: recomputed === log.hash, recomputed };
}
export const BOT_INTERFACE_DOC = `// A bot is a JS function: visible state in, integer bid or null (pass) out.
export const myBot = {
  id: 'my-bot', name: 'MyBot',
  bid(state) {
    // state: { seed, playing, seat, orderIndex, ordersLeft,
    //          size, ceiling, cost, capacityLeft, random01 }
    // Valid bid: integer, > cost (3/unit), <= ceiling,
    //            and capacityLeft >= size. Lowest valid bid wins;
    //            equal bids -> Seat A (fixed). Winner earns bid - cost.
    if (state.capacityLeft < state.size) return null; // pass
    return Math.min(state.ceiling, state.cost + 2);
  },
};
// Add it to REFERENCE_BOTS in src/reference-bots.js and it
// appears in the Arena, Leaderboard and Version screens.`;
