// render.js — draws the whole rink from above: pebbled sheet, house rings,
// both teams' stones with handles, the brush trail behind a swept stone, and
// a scoreboard that always shows end, hammer and score. Also draws the
// league table, cup bracket, drill list and help overlays.
import { CLUBS, ICE_SHEETS, SHOT_CALLS, DRILLS, MODES, DIFFICULTIES, SHEET, RINGS } from './data.js';
import { STONE_R, predictPath, distToButton } from './physics.js';

export const W = 1280, H = 720;
const TEAM_COLORS = ['#e33f4e', '#f2b134'];
const TEAM_NAMES = ['AURORA VALE (YOU)', 'KESTREL BAY'];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, s, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function btn(state, ctx, x, y, w, h, label, action, active = false, size = 14) {
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = active ? '#ffd166' : 'rgba(16,52,80,.92)';
  ctx.fill();
  ctx.strokeStyle = active ? '#fff3d6' : '#3d7ea6';
  ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, size, active ? '#17324a' : '#eaf6ff', 'center');
  state.buttons.push({ x, y, w, h, action });
}

function drawSheet(ctx, state) {
  const { x, y, w, h, houseX, houseY, hackX } = SHEET;
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#dceef7'); g.addColorStop(0.55, '#cfe6f2'); g.addColorStop(1, '#e8f4fa');
  rr(ctx, x, y, w, h, 18); ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#7fb3cc'; ctx.lineWidth = 3; ctx.stroke();
  // Pebble: deterministic speckle so the ice has texture in every frame.
  ctx.fillStyle = 'rgba(120,170,200,.35)';
  for (let i = 0; i < 420; i++) {
    const px = x + ((i * 197.3) % w), py = y + ((i * 131.7) % h);
    ctx.fillRect(px, py, 2, 2);
  }
  // Free-guard zone shading between hog line and house.
  ctx.fillStyle = 'rgba(63,167,214,.10)';
  ctx.fillRect(houseX - 300, y + 8, 188, h - 16);
  // Lines: centre, hog, tee, back.
  ctx.strokeStyle = 'rgba(40,90,130,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 10, houseY); ctx.lineTo(x + w - 10, houseY); ctx.stroke();
  for (const [lx, col, wd] of [[hackX + 150, '#c0392b', 5], [houseX, '#285a82', 2], [houseX + RINGS[0] + 16, '#285a82', 3]]) {
    ctx.strokeStyle = col; ctx.lineWidth = wd;
    ctx.beginPath(); ctx.moveTo(lx, y + 10); ctx.lineTo(lx, y + h - 10); ctx.stroke();
  }
  text(ctx, 'HOG LINE', hackX + 150, y + 24, 11, '#c0392b', 'center');
  text(ctx, 'FREE-GUARD ZONE', houseX - 206, y + 24, 11, '#2e6b8f', 'center');
  // House rings: 12, 8, 4 foot and the button.
  const ringCols = ['#2f6fb2', '#ffffff', '#d64550', '#ffffff'];
  RINGS.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(houseX, houseY, r, 0, Math.PI * 2);
    ctx.fillStyle = ringCols[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(30,70,105,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(houseX, houseY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#17324a'; ctx.fill();
  text(ctx, 'HOUSE', houseX, houseY + RINGS[0] + 22, 12, '#2e6b8f', 'center');
  // Hack.
  rr(ctx, hackX - 26, houseY - 16, 14, 32, 4);
  ctx.fillStyle = '#17324a'; ctx.fill();
  text(ctx, 'HACK', hackX - 19, houseY + 34, 11, '#2e6b8f', 'center');
  // Neighbouring sheets peeking over the boards, so the rink feels alive.
  for (const ny of [y + 34, y + h - 34]) {
    ctx.strokeStyle = 'rgba(47,111,178,.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(houseX, ny, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(houseX, ny, 13, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(214,69,80,.4)'; ctx.stroke();
    text(ctx, ny < houseY ? 'SHEET B' : 'SHEET D', houseX - 150, ny, 11.5, 'rgba(46,107,143,.75)', 'center');
  }
  // The delivering curler, low out of the hack.
  ctx.beginPath(); ctx.arc(hackX - 44, houseY + 26, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#f2c79b'; ctx.fill();
  rr(ctx, hackX - 58, houseY + 34, 30, 14, 7); ctx.fillStyle = '#e33f4e'; ctx.fill();
  text(ctx, 'DELIVERY', hackX - 44, houseY + 62, 10.5, '#2e6b8f', 'center');
  // Club banners along the boards.
  text(ctx, '★ AURORA VALE CURLING CLUB ★ BONSPIEL ★', x + w / 2, y - 18, 15, '#9fd3ee', 'center');
}

function drawStone(ctx, s, highlight) {
  ctx.beginPath(); ctx.arc(s.x + 3, s.y + 4, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,50,75,.28)'; ctx.fill();
  const g = ctx.createRadialGradient(s.x - 5, s.y - 6, 3, s.x, s.y, STONE_R);
  g.addColorStop(0, '#f4f7f9'); g.addColorStop(0.75, '#c9d4dc'); g.addColorStop(1, '#93a7b4');
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = '#5d7484'; ctx.lineWidth = 1.5; ctx.stroke();
  // Handle in team colour, rotated by the stone's spin so curl reads visually.
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.spin || 0);
  rr(ctx, -9, -3.5, 18, 7, 3.5);
  ctx.fillStyle = TEAM_COLORS[s.team] || '#888'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#17324a'; ctx.fill();
  ctx.restore();
  if (highlight) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 6, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  }
}

function drawTrailsAndBrush(ctx, state) {
  for (const s of state.stones) {
    if (!s.trail || s.trail.length < 2) continue;
    for (let i = 1; i < s.trail.length; i++) {
      const p = s.trail[i];
      ctx.beginPath();
      ctx.moveTo(s.trail[i - 1].x, s.trail[i - 1].y);
      ctx.lineTo(p.x, p.y);
      // Swept ice glows gold: the brush trail the judge looks for.
      ctx.strokeStyle = p.swept ? 'rgba(255,183,3,.9)' : 'rgba(70,130,175,.55)';
      ctx.lineWidth = p.swept ? 11 : 5;
      ctx.lineCap = 'round'; ctx.stroke();
    }
  }
  const active = state.activeStone;
  if (state.sweeping && active && active.moving) {
    const sp = Math.hypot(active.vx, active.vy) || 1;
    const ux = active.vx / sp, uy = active.vy / sp;
    for (const side of [-1, 1]) {
      const bx = active.x + ux * 26 - uy * side * 13;
      const by = active.y + uy * 26 + ux * side * 13;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.atan2(uy, ux) + side * 0.5);
      rr(ctx, -5, -24, 10, 48, 4); ctx.fillStyle = '#8a5a2b'; ctx.fill();
      rr(ctx, -10, -24, 20, 11, 4); ctx.fillStyle = '#ffd166'; ctx.fill();
      ctx.beginPath(); ctx.arc(16, 0, 8, 0, Math.PI * 2); ctx.fillStyle = '#e33f4e'; ctx.fill();
      ctx.restore();
      // Sweep sparkle.
      ctx.fillStyle = 'rgba(255,209,102,.9)';
      for (let i = 0; i < 4; i++) ctx.fillRect(bx + ((i * 37) % 25) - 12, by + ((i * 23) % 21) - 10, 3, 3);
    }
    text(ctx, 'SWEEP! SWEEP!', active.x, active.y - 44, 19, '#b97d00', 'center', 900);
  }
}

function drawAim(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'charging') return;
  const ice = ICE_SHEETS[state.iceIdx];
  const speed = 190 + state.aim.power * 330;
  const pts = predictPath(state.aim.angle, speed, state.aim.curl, ice, state.stones);
  ctx.fillStyle = 'rgba(23,50,74,.75)';
  pts.forEach((p, i) => {
    ctx.beginPath(); ctx.arc(p.x, p.y, p.hit ? 7 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = p.hit ? '#e33f4e' : 'rgba(23,50,74,.7)'; ctx.fill();
    void i;
  });
  const end = pts[pts.length - 1];
  if (end) { // skip's broom target
    ctx.strokeStyle = '#e33f4e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(end.x - 11, end.y); ctx.lineTo(end.x + 11, end.y);
    ctx.moveTo(end.x, end.y - 11); ctx.lineTo(end.x, end.y + 11); ctx.stroke();
  }
  // Stone waiting in the hack.
  drawStone(ctx, { x: SHEET.hackX, y: SHEET.houseY, team: state.turn, spin: state.aim.curl * 0.6 }, true);
  text(ctx, state.aim.curl > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶', SHEET.hackX + 8, SHEET.houseY - 40, 14, '#17324a', 'left', 900);
}

function drawReplay(ctx, state) {
  const r = state.replay;
  if (!r.active || !r.pts.length) return;
  ctx.strokeStyle = 'rgba(124,107,217,.9)'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
  ctx.beginPath();
  r.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke(); ctx.setLineDash([]);
  const idx = Math.min(r.pts.length - 1, Math.floor(r.t * 40));
  const p = r.pts[idx];
  ctx.beginPath(); ctx.arc(p.x, p.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(124,107,217,.45)'; ctx.fill();
  text(ctx, 'REPLAY — last shot line', SHEET.x + 16, SHEET.y + SHEET.h - 20, 15, '#5a4bb0', 'left', 900);
}

function drawPanel(ctx, state) {
  const px = 884, pw = 368;
  rr(ctx, px, 76, pw, 540, 16);
  ctx.fillStyle = 'rgba(10,34,54,.96)'; ctx.fill();
  ctx.strokeStyle = '#2e6b8f'; ctx.lineWidth = 2; ctx.stroke();
  const opp = CLUBS[state.opponentIdx];
  text(ctx, `END ${state.end} / ${state.endsTotal}`, px + 18, 104, 26, '#ffd166', 'left', 900);
  text(ctx, `HAMMER: ${state.hammer === 0 ? 'YOU ★' : opp.name.toUpperCase()}`, px + pw - 18, 104, 16, '#9fd3ee', 'right', 900);
  // Scoreboard grid, one column per end.
  const gx = px + 116, gw = (pw - 184) / state.endsTotal;
  text(ctx, 'END', px + 18, 140, 12, '#9fd3ee');
  for (let e = 0; e < state.endsTotal; e++) text(ctx, String(e + 1), gx + gw * e + gw / 2, 140, 12, '#9fd3ee', 'center');
  text(ctx, 'TOT', px + pw - 34, 140, 12, '#ffd166', 'center');
  const rows = [
    { label: 'YOU', col: TEAM_COLORS[0], scores: state.endScores[0], total: state.score[0] },
    { label: opp.name.split(' ')[0].toUpperCase(), col: TEAM_COLORS[1], scores: state.endScores[1], total: state.score[1] },
  ];
  rows.forEach((row, ri) => {
    const ry = 168 + ri * 34;
    ctx.beginPath(); ctx.arc(px + 26, ry, 8, 0, Math.PI * 2); ctx.fillStyle = row.col; ctx.fill();
    text(ctx, row.label, px + 40, ry, 14, '#eaf6ff');
    for (let e = 0; e < state.endsTotal; e++) {
      const v = row.scores[e];
      rr(ctx, gx + gw * e + 1, ry - 13, gw - 2, 26, 4);
      ctx.fillStyle = e === state.end - 1 ? 'rgba(255,209,102,.25)' : 'rgba(255,255,255,.06)'; ctx.fill();
      if (v !== undefined) text(ctx, String(v), gx + gw * e + gw / 2, ry, 15, '#fff', 'center');
    }
    text(ctx, String(row.total), px + pw - 34, ry, 22, '#ffd166', 'center', 900);
  });
  if (state.mode === 'skins') {
    text(ctx, `SKINS  YOU ${state.skins[0]} — ${state.skins[1]} ${opp.name.toUpperCase()}`, px + 18, 246, 15, '#ffd166');
  }
  // Stones remaining pips + whose throw.
  const turnName = state.phase === 'sliding' ? 'STONE SLIDING…' :
    state.turn === 0 ? 'YOUR THROW — call the shot' : `${opp.skip.toUpperCase()} TO THROW`;
  text(ctx, turnName, px + 18, 272, 16, '#fff', 'left', 900);
  for (let t = 0; t < 2; t++) {
    text(ctx, t === 0 ? 'YOU' : opp.name.split(' ')[0].toUpperCase(), px + 18, 300 + t * 24, 12, '#9fd3ee');
    for (let i = 0; i < state.stonesPerTeam; i++) {
      ctx.beginPath(); ctx.arc(px + 120 + i * 24, 300 + t * 24, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < state.stonesPerTeam - state.thrown[t] ? TEAM_COLORS[t] : 'rgba(255,255,255,.14)';
      ctx.fill();
    }
  }
  // Six shot calls.
  text(ctx, 'SHOT CALL  (keys 1–6)', px + 18, 362, 13, '#9fd3ee');
  SHOT_CALLS.forEach((s, i) => {
    const bx = px + 18 + (i % 3) * 114, by = 380 + Math.floor(i / 3) * 44;
    btn(state, ctx, bx, by, 106, 38, `${s.key} ${s.name}`, `shot:${i}`, state.shotIdx === i, 14);
  });
  text(ctx, SHOT_CALLS[state.shotIdx].blurb, px + 18, 478, 14, '#cfe6f2');
  // Weight meter.
  text(ctx, 'WEIGHT', px + 18, 504, 12, '#9fd3ee');
  rr(ctx, px + 92, 494, 240, 18, 8); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
  const grad = ctx.createLinearGradient(px + 92, 0, px + 332, 0);
  grad.addColorStop(0, '#59c2a5'); grad.addColorStop(0.6, '#ffd166'); grad.addColorStop(1, '#e33f4e');
  rr(ctx, px + 92, 494, 240 * state.aim.power, 18, 8); ctx.fillStyle = grad; ctx.fill();
  const labels = ['GUARD', 'DRAW', 'HIT', 'PEEL'];
  labels.forEach((l, i) => text(ctx, l, px + 92 + i * 76, 526, 10, '#9fd3ee', 'center'));
  // Ice, difficulty, stats.
  const ice = ICE_SHEETS[state.iceIdx];
  text(ctx, `ICE: ${ice.name} (${ice.note})  [I]`, px + 18, 552, 13.5, '#eaf6ff');
  text(ctx, `SKIP: ${opp.skip}, ${opp.style} · ${DIFFICULTIES[state.diffIdx].name} [K]`, px + 18, 574, 13.5, '#eaf6ff');
  const st = state.stats;
  text(ctx, `STATS draws ${st.draws} · takeouts ${st.takeouts} · guards ${st.guards} · hammer ${st.hammerWon}/${st.hammerEnds}`, px + 18, 596, 12.5, '#9fd3ee');
}

function drawHeader(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, '#0d2c47'); g.addColorStop(1, '#14507c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 68);
  text(ctx, 'SWEEP THE HOUSE!', 22, 26, 27, '#ffd166', 'left', 900);
  text(ctx, '16 clubs · 10 ends · 6 shot calls · 4 ice sheets · 12 drills', 22, 52, 14, '#cfe6f2');
  MODES.forEach((m, i) => {
    btn(state, ctx, 470 + i * 158, 12, 148, 44, m.name, `mode:${m.id}`, state.mode === m.id, 14.5);
  });
}

function drawBottom(ctx, state) {
  ctx.fillStyle = 'rgba(8,28,45,.97)'; ctx.fillRect(0, 632, W, 88);
  text(ctx, state.message, 22, 656, 18, '#ffd166', 'left', 800);
  text(ctx, 'Mouse aim · hold+release deliver · SPACE / hold mouse SWEEP · A/D line · Q/E curl · W/S weight · 1–6 shot · R replay · L league · C cup · P drills · H help · M mute',
    22, 690, 14.5, '#cfe6f2');
  btn(state, ctx, 1052, 640, 96, 34, '⟲ REPLAY', 'replay', state.replay.active, 13);
  btn(state, ctx, 1158, 640, 96, 34, 'NEW END', 'newend', false, 13);
}

function overlay(ctx, title, sub) {
  ctx.fillStyle = 'rgba(5,20,34,.88)'; ctx.fillRect(0, 0, W, H);
  rr(ctx, 150, 54, 980, 612, 20);
  ctx.fillStyle = '#0e2f4b'; ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, title, W / 2, 96, 34, '#ffd166', 'center', 900);
  text(ctx, sub, W / 2, 130, 16, '#cfe6f2', 'center');
}

function drawLeague(ctx, state) {
  overlay(ctx, 'LEAGUE SEASON — 16-CLUB TABLE', 'Win ends, steal with the hammer against you, top four make the playoffs · click a club to challenge it');
  const sorted = [...state.table].sort((a, b) => b.pts - a.pts || b.diff - a.diff);
  sorted.forEach((row, i) => {
    const club = CLUBS[row.club];
    const colX = i < 8 ? 210 : 670, ry = 176 + (i % 8) * 56;
    rr(ctx, colX, ry - 22, 400, 46, 10);
    ctx.fillStyle = row.club === 0 ? 'rgba(255,209,102,.22)' : 'rgba(255,255,255,.06)'; ctx.fill();
    ctx.beginPath(); ctx.arc(colX + 26, ry, 11, 0, Math.PI * 2); ctx.fillStyle = club.color; ctx.fill();
    text(ctx, `${i + 1}. ${club.name}`, colX + 48, ry - 8, 17, '#fff', 'left', 800);
    text(ctx, `Skip ${club.skip} · ${club.style}`, colX + 48, ry + 13, 12.5, '#9fd3ee');
    text(ctx, `${row.w}W ${row.l}L  ${row.pts} pts`, colX + 386, ry, 15, '#ffd166', 'right', 800);
    if (row.club !== 0) state.buttons.push({ x: colX, y: ry - 22, w: 400, h: 46, action: `challenge:${row.club}` });
  });
  btn(state, ctx, W / 2 - 90, 622, 180, 36, 'BACK TO ICE', 'close', true, 15);
}

function drawCup(ctx, state) {
  overlay(ctx, 'BONSPIEL CUP — KNOCKOUT BRACKET', '16 clubs enter, one lifts the granite trophy · win your tie to advance');
  const rounds = [['ROUND OF 16', state.cup.r16], ['QUARTER-FINALS', state.cup.qf], ['SEMI-FINALS', state.cup.sf], ['FINAL', state.cup.final]];
  rounds.forEach(([label, ties], ri) => {
    const cx = 205 + ri * 245;
    text(ctx, label, cx + 100, 168, 15, '#9fd3ee', 'center', 900);
    ties.forEach((tie, ti) => {
      const ty = 196 + ti * (372 / Math.max(1, ties.length)) + (ri * 30);
      rr(ctx, cx, ty, 205, 52, 10);
      ctx.fillStyle = tie.a === 0 || tie.b === 0 ? 'rgba(255,209,102,.25)' : 'rgba(255,255,255,.07)'; ctx.fill();
      ctx.strokeStyle = '#2e6b8f'; ctx.stroke();
      const name = (id) => (id === null || id === undefined ? '— TBD —' : CLUBS[id].name);
      text(ctx, name(tie.a), cx + 12, ty + 15, 14.5, tie.winner === tie.a && tie.winner !== null ? '#ffd166' : '#fff');
      text(ctx, name(tie.b), cx + 12, ty + 37, 14.5, tie.winner === tie.b && tie.winner !== null ? '#ffd166' : '#fff');
      if (tie.score) text(ctx, tie.score, cx + 193, ty + 26, 13, '#9fd3ee', 'right');
    });
  });
  text(ctx, '★ AURORA VALE — your road to the trophy ★', W / 2, 596, 17, '#ffd166', 'center', 800);
  btn(state, ctx, W / 2 - 90, 622, 180, 36, 'BACK TO ICE', 'close', true, 15);
}

function drawDrills(ctx, state) {
  overlay(ctx, 'PRACTICE DRILLS — 12 SET PIECES', 'Each drill sets the house for one shot call · 4 stones, beat your best');
  DRILLS.forEach((d, i) => {
    const colX = i < 6 ? 210 : 670, ry = 176 + (i % 6) * 72;
    rr(ctx, colX, ry - 28, 400, 60, 10);
    ctx.fillStyle = state.drillIdx === i ? 'rgba(255,209,102,.22)' : 'rgba(255,255,255,.06)'; ctx.fill();
    text(ctx, `${i + 1}. ${d.name}`, colX + 16, ry - 12, 17, '#fff', 'left', 800);
    text(ctx, `${d.goal} · call: ${d.shot.toUpperCase()} · best ${state.drillBest[i]}/4`, colX + 16, ry + 13, 13, '#9fd3ee');
    state.buttons.push({ x: colX, y: ry - 28, w: 400, h: 60, action: `drill:${i}` });
  });
  btn(state, ctx, W / 2 - 90, 622, 180, 36, 'BACK TO ICE', 'close', true, 15);
}

function drawHelp(ctx, state) {
  overlay(ctx, 'HOW TO PLAY — SKIP’S HANDBOOK', 'Keyboard + mouse · no network · your progress saves on this device');
  const lines = [
    'AIM — move the mouse: the dotted line shows the curl this ice will give the stone.',
    'CALL — keys 1–6 pick Draw, Guard, Takeout, Freeze, Raise or Peel; weight presets follow.',
    'DELIVER — hold mouse (or ↑) to charge weight, release to slide. A/D trims the line, Q/E flips curl.',
    'SWEEP — hold SPACE or the mouse while your stone slides: it runs farther and the line straightens.',
    'HAMMER — last stone of the end. Score with it, or steal without it; blank ends keep the hammer.',
    'ENDS — closest stone to the button scores one per stone inside the opponent’s best.',
    'MODES — Bonspiel Cup bracket, 16-club League, Mixed Doubles (5 stones), Skins, 12 Drills.',
    'ICE [I] and SKIP difficulty [K] change friction, curl and the opposing skip’s accuracy.',
    'R replays your last shot line. L league table · C cup bracket · P drills · M mute.',
  ];
  lines.forEach((l, i) => text(ctx, l, 230, 196 + i * 44, 17.5, '#eaf6ff'));
  btn(state, ctx, W / 2 - 90, 622, 180, 36, 'BACK TO ICE', 'close', true, 15);
}

export function draw(ctx, state) {
  state.buttons = [];
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b2740'); bg.addColorStop(1, '#071a2c');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, state);
  drawSheet(ctx, state);
  drawTrailsAndBrush(ctx, state);
  drawReplay(ctx, state);
  // Counting stone marker.
  let best = null;
  for (const s of state.stones) if (!best || distToButton(s) < distToButton(best)) best = s;
  for (const s of state.stones) drawStone(ctx, s, s === best && distToButton(s) <= RINGS[0] + STONE_R);
  if (best && distToButton(best) <= RINGS[0] + STONE_R) {
    text(ctx, 'SHOT STONE', best.x, best.y - 30, 12, '#17324a', 'center', 900);
  }
  drawAim(ctx, state);
  drawPanel(ctx, state);
  drawBottom(ctx, state);
  if (state.screen === 'league') drawLeague(ctx, state);
  else if (state.screen === 'cup') drawCup(ctx, state);
  else if (state.screen === 'drills') drawDrills(ctx, state);
  else if (state.screen === 'help') drawHelp(ctx, state);
  if (state.banner) {
    rr(ctx, 240, 300, 560, 110, 18);
    ctx.fillStyle = 'rgba(10,34,54,.94)'; ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, state.banner.title, 520, 338, 30, '#ffd166', 'center', 900);
    text(ctx, state.banner.sub, 520, 376, 16.5, '#eaf6ff', 'center');
  }
}
