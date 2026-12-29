// main.js — game state and flow: modes (cup, league, mixed doubles, skins,
// drills), end-by-end match play with hammer, player delivery and sweeping,
// AI skip turns, scoring, replay of the last shot, and saved progress.
import { CLUBS, ICE_SHEETS, SHOT_CALLS, DRILLS, MODES, DIFFICULTIES, SHEET } from './data.js';
import { makeStone, deliverStone, stepStones, anyMoving, scoreEnd, distToButton } from './physics.js';
import { chooseAiShot, aimAt } from './ai.js';
import { draw, W, H } from './render.js';
import { applyShotScene } from './shots.js';
import { setRumble, clickStone, sweepSwish, endChime, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let seed = 20261229;
function rng() { // mulberry32, seeded so showcase scenes are stable
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function freshTable() {
  return CLUBS.map((c, i) => ({
    club: i, w: Math.max(0, 9 - Math.floor(i / 2)), l: Math.floor(i / 2),
    pts: Math.max(0, 18 - i), diff: 24 - i * 3,
  }));
}
function freshCup() {
  const order = [0, 15, 7, 8, 3, 12, 4, 11, 1, 14, 6, 9, 2, 13, 5, 10];
  const r16 = [];
  for (let i = 0; i < 16; i += 2) r16.push({ a: order[i], b: order[i + 1], winner: null, score: '' });
  const blank = (n) => Array.from({ length: n }, () => ({ a: null, b: null, winner: null, score: '' }));
  return { r16, qf: blank(4), sf: blank(2), final: blank(1) };
}

const state = {
  mode: 'cup', screen: 'match', opponentIdx: 1, iceIdx: 1, diffIdx: 1,
  end: 1, endsTotal: 8, stonesPerTeam: 8, hammer: 0,
  score: [0, 0], endScores: [[], []], skins: [0, 0],
  stones: [], thrown: [0, 0], turn: 1, phase: 'aim',
  aim: { angle: 0, power: 0.57, curl: 1 }, shotIdx: 0,
  sweeping: false, activeStone: null, message: '', banner: null,
  stats: { draws: 0, takeouts: 0, guards: 0, hammerWon: 0, hammerEnds: 0 },
  table: freshTable(), cup: freshCup(),
  drillIdx: 0, drillBest: DRILLS.map(() => 0), drillHits: 0,
  replay: { pts: [], t: 0, active: false },
  buttons: [], aiTimer: 0, bannerTimer: 0, chargeDir: 1, frozen: false,
  mouseDown: false, spaceDown: false, sweepTick: 0, lastCollide: 0,
};

function save() {
  try {
    localStorage.setItem('sweep-the-house', JSON.stringify({
      table: state.table, cup: state.cup, drillBest: state.drillBest, stats: state.stats,
    }));
  } catch { /* private mode: play on without saving */ }
}
function load() {
  try {
    const raw = localStorage.getItem('sweep-the-house');
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d.table) state.table = d.table;
    if (d.cup) state.cup = d.cup;
    if (d.drillBest) state.drillBest = d.drillBest;
    if (d.stats) state.stats = d.stats;
  } catch { /* corrupted save: start fresh */ }
}

function say(msg) { state.message = msg; statusEl.textContent = msg; }

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.activeStone = null;
  state.sweeping = false;
  state.banner = null;
  if (state.mode === 'doubles') {
    // Mixed doubles: one pre-placed stone each, guard and house.
    const guard = makeStone(1 - state.hammer, SHEET.houseX - 185, SHEET.houseY);
    const house = makeStone(state.hammer, SHEET.houseX - 8, SHEET.houseY + 22);
    state.stones.push(guard, house);
  }
  state.turn = 1 - state.hammer; // hammer throws last
  state.phase = state.turn === 0 ? 'aim' : 'aiWait';
  state.aiTimer = 1.1;
  say(`End ${state.end} of ${state.endsTotal}. ${state.hammer === 0 ? 'You hold the hammer — last stone is yours.' : `${CLUBS[state.opponentIdx].name} hold the hammer.`}`);
}

function newMatch(modeId, opponentIdx) {
  const mode = MODES.find((m) => m.id === modeId) || MODES[0];
  state.mode = mode.id;
  state.endsTotal = mode.ends;
  state.stonesPerTeam = mode.stones;
  if (opponentIdx !== undefined) state.opponentIdx = opponentIdx;
  state.end = 1; state.score = [0, 0]; state.endScores = [[], []];
  state.skins = [0, 0]; state.hammer = rng() < 0.5 ? 0 : 1;
  state.screen = mode.id === 'drills' ? 'drills' : 'match';
  startEnd();
  say(`${mode.name}: ${mode.blurb}. You vs ${CLUBS[state.opponentIdx].name} (Skip ${CLUBS[state.opponentIdx].skip}).`);
}

function startDrill(idx) {
  state.mode = 'drills'; state.drillIdx = idx; state.screen = 'match';
  state.endsTotal = 1; state.end = 1; state.stonesPerTeam = 4;
  state.score = [0, 0]; state.endScores = [[], []]; state.hammer = 0;
  const drill = DRILLS[idx];
  state.shotIdx = Math.max(0, SHOT_CALLS.findIndex((s) => s.id === drill.shot));
  state.aim.power = SHOT_CALLS[state.shotIdx].weight;
  state.drillHits = 0;
  setupDrillStones();
  state.thrown = [0, 4]; state.turn = 0; state.phase = 'aim';
  say(`Drill ${idx + 1}: ${drill.name} — ${drill.goal}. 4 stones.`);
}

function setupDrillStones() {
  const hx = SHEET.houseX, hy = SHEET.houseY;
  state.stones = [];
  const put = (team, x, y) => state.stones.push(makeStone(team, x, y));
  const id = DRILLS[state.drillIdx].shot;
  if (id === 'takeout') { put(1, hx - 14, hy - 18); put(1, hx + 44, hy + 36); }
  else if (id === 'freeze') { put(1, hx - 20, hy - 24); put(0, hx + 52, hy + 40); }
  else if (id === 'raise') { put(0, hx - 190, hy + 6); put(1, hx + 30, hy - 38); }
  else if (id === 'peel') { put(1, hx - 196, hy); put(1, hx - 10, hy + 26); }
  else if (id === 'guard') { put(0, hx - 16, hy - 20); put(1, hx + 48, hy + 30); }
  else { put(1, hx - 196, hy - 8); put(1, hx + 56, hy - 42); }
}

function deliver(team, angle, speed, curl) {
  const stone = makeStone(team, SHEET.hackX, SHEET.houseY);
  deliverStone(stone, angle, speed, curl);
  state.stones.push(stone);
  state.activeStone = stone;
  state.thrown[team]++;
  state.phase = 'sliding';
  state.replay.active = false;
}

function playerDeliver() {
  const speed = 190 + state.aim.power * 330;
  deliver(0, state.aim.angle, speed, state.aim.curl);
  const shot = SHOT_CALLS[state.shotIdx].id;
  if (shot === 'draw' || shot === 'freeze') state.stats.draws++;
  if (shot === 'takeout' || shot === 'peel') state.stats.takeouts++;
  if (shot === 'guard') state.stats.guards++;
  say(`${SHOT_CALLS[state.shotIdx].name} away — hold SPACE to sweep it home!`);
}

function aiDeliver() {
  const opp = CLUBS[state.opponentIdx];
  const call = chooseAiShot({
    stones: state.stones, aiTeam: 1, hammer: state.hammer,
    stonesLeft: state.stonesPerTeam - state.thrown[1], rng,
  });
  const error = DIFFICULTIES[state.diffIdx].error * (92 / opp.rating);
  const { angle, speed, curlDir } = aimAt(call, ICE_SHEETS[state.iceIdx], error, rng);
  deliver(1, angle, speed, curlDir);
  say(`${opp.skip} calls the ${call.shot}…`);
}

function afterStoneStops() {
  setRumble(0);
  state.sweeping = false;
  if (state.activeStone && state.activeStone.trail.length > 3) {
    state.replay.pts = state.activeStone.trail.map((p) => ({ x: p.x, y: p.y }));
  }
  state.activeStone = null;
  if (state.mode === 'drills') {
    const result = scoreEnd(state.stones);
    if (result.team === 0 && result.points > 0) state.drillHits++;
    if (state.thrown[0] >= state.stonesPerTeam) {
      state.drillBest[state.drillIdx] = Math.max(state.drillBest[state.drillIdx], state.drillHits);
      state.banner = { title: `DRILL ${state.drillHits}/4`, sub: `${DRILLS[state.drillIdx].name} complete — press P for the next drill` };
      state.phase = 'done'; save();
    } else {
      setupDrillStones();
      state.turn = 0; state.phase = 'aim';
      say(`Drill stone ${state.thrown[0] + 1} of 4 — ${DRILLS[state.drillIdx].goal}.`);
    }
    return;
  }
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (totalThrown >= state.stonesPerTeam * 2) { finishEnd(); return; }
  state.turn = 1 - state.turn;
  if (state.turn === 0) {
    state.phase = 'aim';
    const counting = scoreEnd(state.stones);
    say(counting.team === 0 ? `You count ${counting.points}. Protect it or build the end.` :
      counting.team === 1 ? `They count ${counting.points}. Your call, skip.` : 'House is open. Your throw.');
  } else {
    state.phase = 'aiWait'; state.aiTimer = 1.0;
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const pts = [0, 0];
  if (result.team >= 0) pts[result.team] = result.points;
  state.endScores[0][state.end - 1] = pts[0];
  state.endScores[1][state.end - 1] = pts[1];
  state.score[0] += pts[0]; state.score[1] += pts[1];
  if (state.hammer === 0) {
    state.stats.hammerEnds++;
    if (result.team === 0) state.stats.hammerWon++;
  }
  if (state.mode === 'skins' && result.team >= 0) state.skins[result.team]++;
  const blank = result.team === -1;
  const steal = !blank && result.team !== state.hammer;
  state.banner = {
    title: blank ? 'BLANK END' : `${result.team === 0 ? 'YOU SCORE' : CLUBS[state.opponentIdx].name.toUpperCase() + ' SCORE'} ${result.points}${steal ? ' — STEAL!' : ''}`,
    sub: blank ? 'No score: hammer stays put.' :
      `Score ${state.score[0]}–${state.score[1]} after end ${state.end}. Hammer to ${result.team === 0 ? CLUBS[state.opponentIdx].name : 'you'}.`,
  };
  endChime(result.team === 0);
  if (!blank) state.hammer = 1 - result.team;
  state.phase = 'endDone';
  state.bannerTimer = 2.6;
  save();
}

function finishMatch() {
  const won = state.mode === 'skins' ? state.skins[0] > state.skins[1] : state.score[0] > state.score[1];
  const tied = state.score[0] === state.score[1];
  state.banner = {
    title: tied ? 'EXTRA END — DEAD LEVEL' : won ? '★ YOU WIN THE MATCH ★' : `${CLUBS[state.opponentIdx].name.toUpperCase()} WIN`,
    sub: `Final ${state.score[0]}–${state.score[1]}${state.mode === 'skins' ? ` · skins ${state.skins[0]}–${state.skins[1]}` : ''}. Pick a mode above to play again.`,
  };
  if (tied) { state.endsTotal++; state.end++; state.phase = 'endDone'; state.bannerTimer = 2.6; return; }
  // League table + cup bracket consequences.
  const mine = state.table[0], theirs = state.table[state.opponentIdx];
  if (won) { mine.w++; mine.pts += 2; theirs.l++; } else { theirs.w++; theirs.pts += 2; mine.l++; }
  mine.diff += state.score[0] - state.score[1];
  theirs.diff += state.score[1] - state.score[0];
  advanceCup(won);
  state.phase = 'done';
  save();
}

function advanceCup(won) {
  const rounds = [state.cup.r16, state.cup.qf, state.cup.sf, state.cup.final];
  for (let r = 0; r < rounds.length; r++) {
    const tie = rounds[r].find((t) => (t.a === 0 || t.b === 0) && t.winner === null);
    if (!tie) continue;
    tie.winner = won ? 0 : state.opponentIdx;
    tie.score = `${state.score[0]}–${state.score[1]}`;
    if (won && r < 3) {
      const next = rounds[r + 1][Math.floor(rounds[r].indexOf(tie) / 2)];
      if (next.a === null) next.a = 0; else next.b = 0;
      const other = rounds[r][rounds[r].indexOf(tie) ^ 1];
      const foe = other.winner ?? (other.a === 0 ? other.b : other.a);
      if (foe !== null && foe !== 0) state.opponentIdx = foe;
    }
    break;
  }
}

function update(dt) {
  if (state.frozen) return;
  if (state.replay.active) {
    state.replay.t += dt;
    if (state.replay.t * 40 > state.replay.pts.length + 20) state.replay.active = false;
  }
  if (state.phase === 'charging') {
    state.aim.power += state.chargeDir * dt * 0.55;
    if (state.aim.power > 1) { state.aim.power = 1; state.chargeDir = -1; }
    if (state.aim.power < 0.08) { state.aim.power = 0.08; state.chargeDir = 1; }
  }
  if (state.phase === 'aiWait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiDeliver();
  }
  if (state.phase === 'sliding') {
    const before = state.stones.map((s) => Math.hypot(s.vx, s.vy));
    state.sweeping = (state.mouseDown || state.spaceDown) &&
      state.activeStone && state.activeStone.team === 0;
    const steps = 3;
    for (let i = 0; i < steps; i++) {
      stepStones(state.stones, dt / steps, ICE_SHEETS[state.iceIdx], state.sweeping, state.activeStone);
    }
    const active = state.activeStone;
    if (active) setRumble(Math.hypot(active.vx, active.vy) / 2600);
    state.stones.forEach((s, i) => {
      const now = Math.hypot(s.vx, s.vy);
      if (before[i] !== undefined && now > before[i] + 60 && performance.now() - state.lastCollide > 90) {
        clickStone(Math.min(1, now / 420));
        state.lastCollide = performance.now();
      }
    });
    if (state.sweeping) {
      state.sweepTick -= dt;
      if (state.sweepTick <= 0) { sweepSwish(); state.sweepTick = 0.22; }
    }
    if (!anyMoving(state.stones)) afterStoneStops();
  }
  if (state.phase === 'endDone') {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) {
      if (state.end >= state.endsTotal) finishMatch();
      else { state.end++; startEnd(); }
    }
  }
}

function handleAction(action) {
  if (action.startsWith('mode:')) newMatch(action.slice(5));
  else if (action.startsWith('shot:')) {
    state.shotIdx = Number(action.slice(5));
    state.aim.power = SHOT_CALLS[state.shotIdx].weight;
    say(`${SHOT_CALLS[state.shotIdx].name}: ${SHOT_CALLS[state.shotIdx].blurb}.`);
  } else if (action.startsWith('challenge:')) newMatch('league', Number(action.slice(10)));
  else if (action.startsWith('drill:')) startDrill(Number(action.slice(6)));
  else if (action === 'close') state.screen = 'match';
  else if (action === 'replay') {
    if (state.replay.pts.length) { state.replay.active = true; state.replay.t = 0; }
  } else if (action === 'newend') startEnd();
}

function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}

canvas.addEventListener('pointermove', (ev) => {
  const p = canvasPos(ev);
  if (state.phase === 'aim' || state.phase === 'charging') {
    const dx = Math.max(60, p.x - SHEET.hackX);
    state.aim.angle = Math.max(-0.32, Math.min(0.32, Math.atan2(p.y - SHEET.houseY, dx)));
  }
});
canvas.addEventListener('pointerdown', (ev) => {
  const p = canvasPos(ev);
  const hit = state.buttons.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { handleAction(hit.action); return; }
  state.mouseDown = true;
  if (state.phase === 'aim' && state.screen === 'match') {
    state.phase = 'charging'; state.chargeDir = 1;
  }
});
window.addEventListener('pointerup', () => {
  const wasCharging = state.phase === 'charging';
  state.mouseDown = false;
  if (wasCharging) playerDeliver();
});

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === ' ') {
    ev.preventDefault();
    if (!state.spaceDown && state.phase === 'aim') { state.phase = 'charging'; state.chargeDir = 1; }
    state.spaceDown = true;
  } else if (k >= '1' && k <= '6') handleAction(`shot:${Number(k) - 1}`);
  else if (k === 'a' || k === 'arrowleft') state.aim.angle -= 0.008;
  else if (k === 'd' || k === 'arrowright') state.aim.angle += 0.008;
  else if (k === 'q') state.aim.curl = -1;
  else if (k === 'e') state.aim.curl = 1;
  else if (k === 'w' || k === 'arrowup') state.aim.power = Math.min(1, state.aim.power + 0.03);
  else if (k === 's' && state.phase !== 'sliding') state.aim.power = Math.max(0.08, state.aim.power - 0.03);
  else if (k === 'r') handleAction('replay');
  else if (k === 'l') state.screen = state.screen === 'league' ? 'match' : 'league';
  else if (k === 'c') state.screen = state.screen === 'cup' ? 'match' : 'cup';
  else if (k === 'p') state.screen = state.screen === 'drills' ? 'match' : 'drills';
  else if (k === 'h') state.screen = state.screen === 'help' ? 'match' : 'help';
  else if (k === 'escape') state.screen = 'match';
  else if (k === 'i') { state.iceIdx = (state.iceIdx + 1) % ICE_SHEETS.length; say(`Ice: ${ICE_SHEETS[state.iceIdx].name} — ${ICE_SHEETS[state.iceIdx].note}.`); }
  else if (k === 'k') { state.diffIdx = (state.diffIdx + 1) % DIFFICULTIES.length; say(`Opposing skip level: ${DIFFICULTIES[state.diffIdx].name}.`); }
  else if (k === 'm') say(toggleMute() ? 'Sound off.' : 'Sound on.');
});
window.addEventListener('keyup', (ev) => {
  if (ev.key === ' ') {
    state.spaceDown = false;
    if (state.phase === 'charging') playerDeliver();
  }
});

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.width = W; canvas.height = H;
  canvas.style.width = `${W * scale}px`;
  canvas.style.height = `${H * scale}px`;
  canvas.style.left = `${(window.innerWidth - W * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - H * scale) / 2}px`;
}
window.addEventListener('resize', resize);
resize();
load();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
newMatch('cup', 1);
if (shot) applyShotScene(state, shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  draw(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
void distToButton;
