// shots.js — deterministic showcase scenes for screenshots (?shot=cover etc).
// Each scene is the real game state mid-play, never a menu: the cover is end 7
// with both teams in the house, a guard up, and the brush down on a sweeping
// freeze shot, its gold trail bending across the sheet.
import { SHEET } from './data.js';
import { makeStone } from './physics.js';

function place(state, team, x, y, spin = 0) {
  const s = makeStone(team, x, y);
  s.spin = spin;
  state.stones.push(s);
  return s;
}

export function applyShotScene(state, name) {
  if (name === 'league') { state.screen = 'league'; return; }
  if (name === 'cup') { state.screen = 'cup'; return; }
  if (name === 'drills') { state.screen = 'drills'; return; }
  // cover / play: end 7 of 10, hammer with you, score 5–4, freeze in flight.
  state.mode = 'league';
  state.end = 7; state.endsTotal = 10; state.stonesPerTeam = 8;
  state.hammer = 0; state.score = [5, 4];
  state.endScores = [[1, 0, 2, 0, 1, 1], [0, 2, 0, 1, 0, 1]];
  state.thrown = [6, 7];
  state.turn = 0; state.shotIdx = 3; // Freeze
  state.aim.power = 0.55;
  state.message = 'End 7 — freeze on their shot stone and the hammer is still yours. SWEEP!';
  state.stats = { draws: 14, takeouts: 9, guards: 7, hammerWon: 4, hammerEnds: 6 };
  const hx = SHEET.houseX, hy = SHEET.houseY;
  place(state, 1, hx - 18, hy - 26, 0.7);          // their shot stone, 4-foot
  place(state, 0, hx + 34, hy + 30, -0.4);         // your counter, 8-foot
  place(state, 1, hx + 58, hy - 44, 1.9);          // their second
  place(state, 0, hx - 62, hy + 52, 2.6);         // your 12-foot stone
  place(state, 0, hx - 196, hy - 12, 0.2);         // your centre guard
  place(state, 1, hx - 168, hy + 74, -1.2);        // their corner guard
  place(state, 1, hx + 96, hy + 18, 0.9);          // through the house, back ring
  // The freeze shot itself, mid-slide with brushes down and a swept trail.
  const shot = place(state, 0, hx - 238, hy + 58, 1.1);
  shot.vx = 150; shot.vy = -34; shot.moving = true; shot.curl = -1;
  shot.trail = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    shot.trail.push({
      x: SHEET.hackX + (shot.x - SHEET.hackX) * t,
      y: hy + 6 + (shot.y - hy - 6) * t * t + Math.sin(t * 5) * 4,
      swept: i > 9,
    });
  }
  state.activeStone = shot;
  state.sweeping = true;
  state.phase = 'sliding';
  state.frozen = true; // screenshot scene holds this frame
}
