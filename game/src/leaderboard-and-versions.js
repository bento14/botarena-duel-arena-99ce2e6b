// Round-robin leaderboard and same-seeds version comparison, both driven by the real engine.
import { runSealedBidDuel } from './duel-engine.js';

export function runRoundRobinLeaderboard(bots, seeds = [7, 42, 99]) {
  const table = new Map(bots.map((b) => [b.id, {
    id: b.id, name: b.name, tagline: b.tagline, w: 0, d: 0, l: 0, pts: 0, score: 0, duels: 0,
  }]));
  const matrix = {};
  for (let i = 0; i < bots.length; i++) for (let j = i + 1; j < bots.length; j++) {
    // Each pair, both seat orders: every duel plays the orders twice with seats swapped.
    for (const seed of seeds) {
      const log = runSealedBidDuel(bots[i], bots[j], seed);
      const a = table.get(bots[i].id), b = table.get(bots[j].id);
      a.duels++; b.duels++; a.score += log.totalX; b.score += log.totalY;
      if (log.winner === 'draw') { a.d++; b.d++; a.pts += 1; b.pts += 1; }
      else if (log.winner === bots[i].id) { a.w++; b.l++; a.pts += 3; }
      else { b.w++; a.l++; b.pts += 3; }
      matrix[`${bots[i].id}|${bots[j].id}`] = (matrix[`${bots[i].id}|${bots[j].id}`] || 0) + (log.totalX - log.totalY);
    }
  }
  const rows = [...table.values()]
    .map((r) => ({ ...r, avg: r.duels ? (r.score / r.duels).toFixed(1) : '0.0' }))
    .sort((x, y) => y.pts - x.pts || y.score - x.score);
  return { rows, matrix, seeds };
}

// Version X vs Y against the same opponents on the same seeds; list orders where the result changed.
export function compareBotVersions(versionX, versionY, opponents, seeds = [11, 42, 777]) {
  const perOpponent = [];
  const changedOrders = [];
  let totalX = 0, totalY = 0, winsX = 0, winsY = 0, draws = 0;
  for (const opp of opponents) {
    let sx = 0, sy = 0;
    for (const seed of seeds) {
      const lx = runSealedBidDuel(versionX, opp, seed);
      const ly = runSealedBidDuel(versionY, opp, seed);
      sx += lx.totalX; sy += ly.totalX; totalX += lx.totalX; totalY += ly.totalX;
      // Compare order by order: did the version bot win it, and what did it earn?
      const flat = (log) => [...log.playing1.map((r) => ({ ...r, mine: r.winner === 'A', earn: r.winner === 'A' ? r.profit : 0 })),
                             ...log.playing2.map((r) => ({ ...r, mine: r.winner === 'B', earn: r.winner === 'B' ? r.profit : 0 }))];
      const fx = flat(lx), fy = flat(ly);
      fx.forEach((rx, k) => {
        const ry = fy[k];
        if (rx.mine !== ry.mine || rx.earn !== ry.earn) {
          changedOrders.push({
            opponent: opp.name, seed, playing: rx.playing, n: rx.n, size: rx.size, ceiling: rx.ceiling,
            x: rx.mine ? `won +${rx.earn}` : 'lost/pass', y: ry.mine ? `won +${ry.earn}` : 'lost/pass',
          });
        }
      });
    }
    if (sx > sy) winsX++; else if (sy > sx) winsY++; else draws++;
    perOpponent.push({ opponent: opp.name, scoreX: sx, scoreY: sy, diff: sy - sx });
  }
  return { perOpponent, changedOrders, totalX, totalY, diff: totalY - totalX, winsX, winsY, draws, seeds };
}
