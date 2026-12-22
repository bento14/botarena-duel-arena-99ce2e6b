// BotArena screens: Arena, Replay, Leaderboard, Versions, Developer — all driven by the duel engine.
import { runSealedBidDuel, explainOrder, START_CAPACITY } from './duel-engine.js';
import { REFERENCE_BOTS, botById, taktikV1Bot, taktikV2Bot, sprintBot, margeBot, zufallFixBot } from './reference-bots.js';
import { runRoundRobinLeaderboard, compareBotVersions } from './leaderboard-and-versions.js';
import { exportDuelLogJson, importDuelLogJson, BOT_INTERFACE_DOC } from './duel-log-json.js';

const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
let log = runSealedBidDuel(botById('marge'), botById('sparsam'), q.get('seed') || '123');
let cursor = 11; // orders revealed across both playings (0..60)
let timer = null;

const flatRows = () => [...log.playing1, ...log.playing2];
function seatNames(row) { // playing 1: X=A,Y=B · playing 2: swapped
  const x = botById(log.botX).name, y = botById(log.botY).name;
  return row && row.playing === 2 ? [y, x] : [x, y];
}
function botCard(seat, name, tag, bid, cap, score, isWin) {
  return `<div class="card ${seat} ${isWin ? 'win' : ''}"><span class="seat">SEAT ${seat}${seat === 'A' ? ' · tie priority' : ''}</span>
   <h2>${name}</h2><p class="tag">${tag}</p>
   <div class="bid ${bid === null ? 'pass' : ''}">${bid === null ? 'PASS' : bid}<small> ${bid === null ? 'no valid bid' : 'pts sealed bid'}</small></div>
   <div class="kv"><span>Capacity left</span><b>${cap} / ${START_CAPACITY}</b></div>
   <div class="bar"><i style="width:${(cap / START_CAPACITY) * 100}%"></i></div>
   <div class="kv"><span>Score this playing</span><b>${score} pts</b></div></div>`;
}
function duelHtml(cur) {
  const rows = flatRows();
  const row = cur > 0 ? rows[cur - 1] : null;
  const [nameA, nameB] = seatNames(row || rows[0]);
  const botA = REFERENCE_BOTS.find((b) => b.name === nameA), botB = REFERENCE_BOTS.find((b) => b.name === nameB);
  const next = rows[Math.min(cur, 59)];
  const shown = row || { ...next, bidA: null, bidB: null, capA: 24, capB: 24, scoreA: 0, scoreB: 0, winner: null, profit: 0 };
  const verdict = !row ? 'Sealed bids ready — step forward to reveal order 1.'
    : row.winner ? `🏆 ${row.winner === 'A' ? nameA : nameB} wins order ${row.n} · +${row.profit} pts (bid − cost)`
    : `Order ${row.n}: no valid bid — goes to nobody`;
  const strip = rows.map((r, i) => `<i class="${i < cur ? (r.winner ? 'w' + r.winner : 'none') : ''} ${i === cur - 1 ? 'cur' : ''}">${r.n}</i>`).join('');
  const recent = rows.slice(Math.max(0, cur - 5), cur).map((r) => {
    const [a, b] = seatNames(r);
    return `<tr class="${r === row ? 'cur' : ''}"><td>P${r.playing} #${r.n}</td><td>${r.size} units</td><td>≤${r.ceiling}</td><td>cost ${r.cost}</td>
     <td class="wA">${a}: ${r.bidA ?? 'pass'}</td><td class="wB">${b}: ${r.bidB ?? 'pass'}</td>
     <td>${r.winner ? (r.winner === 'A' ? a : b) + ' +' + r.profit : 'nobody'}</td><td>cap ${r.capA}/${r.capB}</td><td>${r.scoreA}–${r.scoreB}</td></tr>`;
  }).join('');
  return `<div class="duelGrid">
    ${botCard('A', nameA, botA.tagline, shown.bidA, shown.capA, shown.scoreA, row && row.winner === 'A')}
    <div class="card orderCard"><span class="seat" style="background:#ffd166">PLAYING ${shown.playing} OF 2 ${shown.playing === 2 ? '· SEATS SWAPPED' : ''}</span>
      <div class="big">Order ${shown.n} / 30</div><div class="units">${'▦'.repeat(shown.size)}${'▢'.repeat(5 - shown.size)}</div>
      <div class="kv"><span>Size</span><b>${shown.size} capacity units</b></div>
      <div class="kv"><span>Price ceiling</span><b>${shown.ceiling} pts</b></div>
      <div class="kv"><span>Cost (3/unit)</span><b>${shown.cost} pts</b></div>
      <div class="verdict">${verdict}</div>
      <div class="muted">Duel totals so far — ${botById(log.botX).name} vs ${botById(log.botY).name}:
        final ${log.totalX}–${log.totalY}${cur >= 60 ? (log.winner === 'draw' ? ' · DRAW' : ' · 🏆 ' + botById(log.winner).name + ' wins the duel') : ' (both playings)'}</div>
    </div>
    ${botCard('B', nameB, botB.tagline, shown.bidB, shown.capB, shown.scoreB, row && row.winner === 'B')}
   </div><div class="strip">${strip}</div>
   <table><tr><th>Order</th><th>Size</th><th>Ceiling</th><th>Cost</th><th>Seat A bid</th><th>Seat B bid</th><th>Winner</th><th>Capacity A/B</th><th>Score A–B</th></tr>${recent}</table>`;
}
function renderArena() {
  $('arenaView').innerHTML = duelHtml(cursor);
  $('seedBig').textContent = log.seed; $('hashBig').textContent = '#' + log.hash;
  $('cursorLabel').textContent = `Revealed ${cursor} / 60 orders (30 + 30 seat-swapped)`;
}
function renderReplay() {
  $('replayView').innerHTML = duelHtml(cursor);
  const row = cursor > 0 ? flatRows()[cursor - 1] : null;
  const [a, b] = seatNames(row);
  $('whyBox').innerHTML = `<b>Why?</b> ${explainOrder(row, a, b)}`;
  $('rSeed').textContent = log.seed; $('rHash').textContent = '#' + log.hash;
  $('seedBig').textContent = log.seed; $('hashBig').textContent = '#' + log.hash;
  $('rSlider').value = cursor;
  $('rLabel').textContent = row ? `Playing ${row.playing}, order ${row.n} / 30` : 'Before order 1';
}
function renderBoard() {
  const { rows, matrix, seeds } = runRoundRobinLeaderboard(REFERENCE_BOTS);
  const diff = (a, b) => a === b ? '—' : (matrix[`${a}|${b}`] ?? -(matrix[`${b}|${a}`] ?? 0));
  const matrixHtml = `<h2 class="sec" style="margin-top:16px">Head-to-head score difference (row − column, all seeds)</h2>
   <table><tr><th></th>${REFERENCE_BOTS.map((b) => `<th>${b.name}</th>`).join('')}</tr>
   ${REFERENCE_BOTS.map((a) => `<tr><td><b>${a.name}</b></td>${REFERENCE_BOTS.map((b) => { const d = diff(a.id, b.id); return `<td class="${d > 0 ? 'pos' : d < 0 ? 'neg' : ''}">${d > 0 ? '+' + d : d}</td>`; }).join('')}</tr>`).join('')}</table>`;
  $('boardView').innerHTML = `<h2 class="sec">🏆 Leaderboard — round-robin, every pair, both seat orders</h2>
   <p class="note">Each pair duels on seeds ${seeds.join(', ')}; every duel plays its 30 orders twice with seats swapped (24 capacity each playing).
   League points: 3 per duel win, 1 per draw. Computed live by the engine — change a bot and the table changes.</p>
   <table><tr><th># Bot</th><th>Style</th><th>W</th><th>D</th><th>L</th><th>League pts</th><th>Total score</th><th>Avg / duel</th></tr>
   ${rows.map((r, i) => `<tr><td><b>${i + 1}. ${r.name}</b></td><td class="muted" style="text-align:left">${r.tagline}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${r.pts}</b></td><td>${r.score}</td><td>${r.avg}</td></tr>`).join('')}</table>
   <p class="note">Reading it: Sprint wins volume at cost+1 but earns 1 pt a win; Marge earns fat margins but passes thin orders;
   Taktik v2 protects capacity for late orders. Same seeds for everyone — the table is a replay, not a sample.</p>${matrixHtml}`;
}
function renderVersions() {
  const cmp = compareBotVersions(taktikV1Bot, taktikV2Bot, [sprintBot, margeBot, zufallFixBot]);
  $('versionsView').innerHTML = `<h2 class="sec">🔬 Version comparison — Taktik v1 (fixed cost+3) vs Taktik v2 (adaptive)</h2>
   <p class="note">Same three opponents, same seeds (${cmp.seeds.join(', ')}), both seat orders. Only the bot version changes.</p>
   <table><tr><th>Opponent</th><th>Taktik v1 score</th><th>Taktik v2 score</th><th>Difference (v2 − v1)</th></tr>
   ${cmp.perOpponent.map((r) => `<tr><td><b>${r.opponent}</b></td><td>${r.scoreX}</td><td>${r.scoreY}</td><td class="${r.diff >= 0 ? 'pos' : 'neg'}">${r.diff >= 0 ? '+' : ''}${r.diff}</td></tr>`).join('')}
   <tr class="cur"><td><b>Total</b></td><td><b>${cmp.totalX}</b></td><td><b>${cmp.totalY}</b></td><td class="${cmp.diff >= 0 ? 'pos' : 'neg'}">${cmp.diff >= 0 ? '+' : ''}${cmp.diff}</td></tr></table>
   <h2 class="sec" style="margin-top:14px">Orders where the result changed (${cmp.changedOrders.length})</h2>
   <table><tr><th>Opponent</th><th>Seed</th><th>Playing</th><th>Order</th><th>Size</th><th>Ceiling</th><th>v1 result</th><th>v2 result</th></tr>
   ${cmp.changedOrders.slice(0, 7).map((c) => `<tr><td>${c.opponent}</td><td>${c.seed}</td><td>${c.playing}</td><td>#${c.n}</td><td>${c.size}</td><td>${c.ceiling}</td><td>${c.x}</td><td class="pos">${c.y}</td></tr>`).join('')}</table>
   <div class="why" style="font-size:16px"><b>Developer:</b> a bot is <code>bid(state) → integer | null</code> (state: size, ceiling, cost, capacityLeft, ordersLeft, random01).
   Export / import a full duel-log JSON on the Developer tab — import re-computes and verifies the log hash.</div>`;
}
function show(tab) {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === 'screen-' + tab));
  if (tab === 'arena') renderArena();
  if (tab === 'replay') renderReplay();
  $('seedBig').textContent = log.seed; $('hashBig').textContent = '#' + log.hash;
  if (tab === 'board') renderBoard();
  if (tab === 'versions') renderVersions();
}
for (const sel of [$('botX'), $('botY')])
  sel.innerHTML = REFERENCE_BOTS.map((b) => `<option value="${b.id}">${b.name}</option>`).join('');
$('botX').value = 'marge'; $('botY').value = 'sparsam';
$('botDoc').textContent = BOT_INTERFACE_DOC;
document.querySelectorAll('#tabs button').forEach((b) => b.onclick = () => show(b.dataset.tab));
const step = (d) => { cursor = Math.max(0, Math.min(60, cursor + d)); renderArena(); renderReplay(); };
$('fwdBtn').onclick = () => step(1); $('backBtn').onclick = () => step(-1);
$('rFwd').onclick = () => step(1); $('rBack').onclick = () => step(-1);
$('rSlider').oninput = (e) => { cursor = +e.target.value; renderReplay(); };
$('playBtn').onclick = () => { clearInterval(timer); timer = setInterval(() => { if (cursor >= 60) return clearInterval(timer); step(1); }, 650); };
$('pauseBtn').onclick = () => clearInterval(timer);
$('newDuel').onclick = () => { log = runSealedBidDuel(botById($('botX').value), botById($('botY').value), $('seedIn').value || '123'); cursor = 0; renderArena(); };
$('openReplay').onclick = () => { log = runSealedBidDuel(botById($('botX').value), botById($('botY').value), $('replaySeed').value || '123'); cursor = 0; renderReplay(); };
$('exportBtn').onclick = () => { $('logJson').value = exportDuelLogJson(log); $('importMsg').textContent = 'Exported seed ' + log.seed + ' #' + log.hash; };
$('importBtn').onclick = () => {
  try {
    const { log: imported, hashOk } = importDuelLogJson($('logJson').value);
    log = imported; cursor = 60;
    $('importMsg').textContent = hashOk ? '✓ Hash verified #' + log.hash + ' — replay loaded' : '✗ Hash mismatch!';
    show('replay');
  } catch (e) { $('importMsg').textContent = 'Import failed: ' + e.message; }
};
// Screenshot / deep-link states: ?shot=arena|replay|board|versions
const shot = q.get('shot');
if (shot === 'replay') { cursor = 41; show('replay'); }
else if (shot === 'board') show('board');
else if (shot === 'versions') show('versions');
else if (shot === 'dev') show('dev');
else show('arena');
