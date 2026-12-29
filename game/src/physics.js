// physics.js — stone motion on ice: sliding friction, rotation curl that
// grows as the stone slows, sweeping that cuts friction and straightens the
// line, elastic stone-on-stone collisions, and end scoring by the rings.
import { SHEET, RINGS } from './data.js';

export const STONE_R = 14;

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, curl: 1, moving: false, trail: [], spin: 0 };
}

export function deliverStone(stone, angle, speed, curlDir) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.curl = curlDir;
  stone.moving = true;
  stone.trail = [{ x: stone.x, y: stone.y }];
}

// One physics step. `sweeping` is true while the brush is down on the moving
// stone: friction drops so it travels farther, and the curl is held off so
// the line visibly straightens — the two things sweeping really does.
export function stepStones(stones, dt, ice, sweeping, active) {
  for (const s of stones) {
    if (!s.moving) continue;
    const speed = Math.hypot(s.vx, s.vy);
    if (speed < 4) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const swept = sweeping && s === active;
    const friction = ice.friction * (swept ? 0.82 : 1);
    const ux = s.vx / speed, uy = s.vy / speed;
    // Curl: lateral acceleration, stronger late as the stone slows.
    const late = Math.max(0, 1 - speed / 300);
    const curlAccel = 7 * ice.curl * (0.35 + late) * (swept ? 0.4 : 1) * s.curl;
    s.vx += (-uy * curlAccel - ux * friction) * dt;
    s.vy += (ux * curlAccel - uy * friction) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.spin += dt * s.curl * 2.2;
    if (s.trail.length === 0 || Math.hypot(s.x - s.trail[s.trail.length - 1].x, s.y - s.trail[s.trail.length - 1].y) > 7) {
      s.trail.push({ x: s.x, y: s.y, swept });
      if (s.trail.length > 220) s.trail.shift();
    }
  }
  collide(stones);
  // Stones that leave the sheet are out of play.
  for (let i = stones.length - 1; i >= 0; i--) {
    const s = stones[i];
    if (s.x > SHEET.x + SHEET.w + 6 || s.x < SHEET.x - 20 ||
        s.y < SHEET.y + 4 || s.y > SHEET.y + SHEET.h - 4) stones.splice(i, 1);
  }
}

function collide(stones) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal-mass elastic exchange along the line of centres, a touch lossy.
      const va = a.vx * nx + a.vy * ny;
      const vb = b.vx * nx + b.vy * ny;
      const rest = 0.93;
      const da = (vb - va) * rest, db = (va - vb) * rest;
      a.vx += da * nx; a.vy += da * ny;
      b.vx += db * nx; b.vy += db * ny;
      a.moving = Math.hypot(a.vx, a.vy) >= 4;
      b.moving = Math.hypot(b.vx, b.vy) >= 4;
      if (a.moving && a.trail.length === 0) a.trail = [{ x: a.x, y: a.y }];
      if (b.moving && b.trail.length === 0) b.trail = [{ x: b.x, y: b.y }];
    }
  }
}

export function anyMoving(stones) { return stones.some((s) => s.moving); }

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

// Score an end: the team with the closest stone counts every stone of theirs
// nearer the button than the opponent's best, stones in the house only.
export function scoreEnd(stones) {
  const inHouse = stones
    .map((s) => ({ team: s.team, d: distToButton(s) }))
    .filter((s) => s.d <= RINGS[0] + STONE_R)
    .sort((a, b) => a.d - b.d);
  if (inHouse.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const bestOther = inHouse.find((s) => s.team !== winner);
  const limit = bestOther ? bestOther.d : Infinity;
  const counting = inHouse.filter((s) => s.team === winner && s.d < limit);
  return { team: winner, points: counting.length, counting };
}

// Simulate a delivery on a clone for the aim guide: the dotted line the skip
// sees, curl included, stopping at first contact.
export function predictPath(angle, speed, curlDir, ice, stones) {
  const ghost = makeStone(-1, SHEET.hackX, SHEET.houseY);
  deliverStone(ghost, angle, speed, curlDir);
  const pts = [];
  for (let t = 0; t < 900; t++) {
    stepStones([ghost], 1 / 60, ice, false, ghost);
    if (t % 6 === 0) pts.push({ x: ghost.x, y: ghost.y });
    if (!ghost.moving) break;
    if (stones.some((s) => Math.hypot(s.x - ghost.x, s.y - ghost.y) < STONE_R * 2)) {
      pts.push({ x: ghost.x, y: ghost.y, hit: true });
      break;
    }
  }
  return pts;
}
