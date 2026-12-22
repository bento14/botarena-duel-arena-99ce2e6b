// BotArena sealed-bid duel engine: deterministic orders, two seat-swapped playings, log hash.
export const ORDERS_PER_DUEL = 30;
export const START_CAPACITY = 24;
export const COST_PER_UNIT = 3;
export const TIE_PRIORITY = 'Seat A (left) wins equal bids — fixed';

export function seedToInt(seed) {
  const s = String(seed);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 30 orders from the seed alone: size 1-5 units, ceiling 8-28 points.
export function generateOrdersFromSeed(seed) {
  const rnd = mulberry32(seedToInt('orders:' + seed));
  const orders = [];
  for (let i = 0; i < ORDERS_PER_DUEL; i++) {
    const size = 1 + Math.floor(rnd() * 5);
    const cost = COST_PER_UNIT * size;
    let ceiling;
    if (rnd() < 0.82) ceiling = Math.min(28, cost + 2 + Math.floor(rnd() * Math.max(1, 27 - cost)));
    else ceiling = 8 + Math.floor(rnd() * 21); // sometimes below cost: nobody can validly bid
    ceiling = Math.max(8, Math.min(28, ceiling));
    orders.push({ n: i + 1, size, ceiling, cost });
  }
  return orders;
}
function validBid(bid, order, capacityLeft) {
  return Number.isInteger(bid) && bid > order.cost && bid <= order.ceiling && capacityLeft >= order.size;
}
// One playing of the 30 orders. seatA/seatB are bot objects {id,name,bid(state)}.
export function playOrdersOnce(orders, seatA, seatB, seed, playing) {
  const cap = { A: START_CAPACITY, B: START_CAPACITY };
  const score = { A: 0, B: 0 };
  const rows = [];
  orders.forEach((order, idx) => {
    const mkState = (seat) => ({
      seed, playing, seat, orderIndex: idx, ordersLeft: ORDERS_PER_DUEL - idx,
      size: order.size, ceiling: order.ceiling, cost: order.cost,
      capacityLeft: cap[seat],
      random01: mulberry32(seedToInt(`${seed}:${playing}:${seat}:${idx}`))(),
    });
    const rawA = seatA.bid(mkState('A'));
    const rawB = seatB.bid(mkState('B'));
    const bidA = validBid(rawA, order, cap.A) ? rawA : null;
    const bidB = validBid(rawB, order, cap.B) ? rawB : null;
    let winner = null; // 'A' | 'B' | null (no valid bid -> nobody)
    if (bidA !== null && bidB !== null) winner = bidA <= bidB ? 'A' : 'B'; // tie -> Seat A
    else if (bidA !== null) winner = 'A';
    else if (bidB !== null) winner = 'B';
    let profit = 0;
    if (winner) {
      const bid = winner === 'A' ? bidA : bidB;
      profit = bid - order.cost;
      cap[winner] -= order.size;
      score[winner] += profit;
    }
    rows.push({
      playing, n: order.n, size: order.size, ceiling: order.ceiling, cost: order.cost,
      bidA, bidB, rawA: rawA ?? null, rawB: rawB ?? null, winner, profit,
      capA: cap.A, capB: cap.B, scoreA: score.A, scoreB: score.B,
    });
  });
  return { rows, scoreA: score.A, scoreB: score.B, capA: cap.A, capB: cap.B };
}
// Full duel: same orders played twice, seats swapped, 24 capacity each playing.
export function runSealedBidDuel(botX, botY, seed) {
  const orders = generateOrdersFromSeed(seed);
  const p1 = playOrdersOnce(orders, botX, botY, seed, 1); // X in Seat A
  const p2 = playOrdersOnce(orders, botY, botX, seed, 2); // Y in Seat A (swapped)
  const totalX = p1.scoreA + p2.scoreB;
  const totalY = p1.scoreB + p2.scoreA;
  const log = {
    game: 'BotArena', version: 1, seed: String(seed),
    botX: botX.id, botY: botY.id, tiePriority: TIE_PRIORITY,
    rules: { orders: 30, startCapacity: 24, costPerUnit: 3 },
    orders, playing1: p1.rows, playing2: p2.rows,
    totalX, totalY,
    winner: totalX > totalY ? botX.id : totalY > totalX ? botY.id : 'draw',
  };
  log.hash = hashDuelLog(log);
  return log;
}
export function hashDuelLog(log) {
  const { hash, ...rest } = log;
  const s = JSON.stringify(rest);
  let h1 = 2166136261, h2 = 424242;
  for (let i = 0; i < s.length; i++) {
    h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 16777619);
    h2 = (Math.imul(h2, 31) + s.charCodeAt(i)) | 0;
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}
export function explainOrder(row, nameA, nameB) {
  if (!row) return 'Step forward to reveal the first sealed bids.';
  const parts = [];
  if (row.bidA === null && row.bidB === null)
    return `No valid bid (a bid must be > cost ${row.cost} and ≤ ceiling ${row.ceiling}, with ${row.size} capacity free) — order ${row.n} goes to nobody, no capacity spent.`;
  if (row.bidA !== null && row.bidB !== null && row.bidA === row.bidB)
    parts.push(`Equal bids ${row.bidA} = ${row.bidB}: fixed Seat-A priority gives it to ${nameA}.`);
  else if (row.bidA !== null && row.bidB !== null)
    parts.push(`Lowest valid bid wins: ${Math.min(row.bidA, row.bidB)} beats ${Math.max(row.bidA, row.bidB)}.`);
  else parts.push(`Only one valid bid (${row.bidA ?? row.bidB}); the other passed or could not bid.`);
  const w = row.winner === 'A' ? nameA : nameB;
  parts.push(`${w} spends ${row.size} capacity, earns bid − cost = +${row.profit} pts.`);
  return parts.join(' ');
}
