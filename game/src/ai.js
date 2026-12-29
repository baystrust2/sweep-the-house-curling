// ai.js — the opposing skip's brain. It reads the house the way a skip does:
// whose stone counts, where the guards sit, whether it holds hammer, and how
// many stones are left, then calls one of the six shots and plays it with an
// error scaled by difficulty and the club's rating.
import { SHEET } from './data.js';
import { distToButton, scoreEnd } from './physics.js';

function bestStone(stones, team) {
  let best = null;
  for (const s of stones) {
    if (s.team !== team) continue;
    if (!best || distToButton(s) < distToButton(best)) best = s;
  }
  return best;
}

function guards(stones) {
  return stones.filter((s) => s.x < SHEET.houseX - 120 && s.x > SHEET.houseX - 300 &&
    Math.abs(s.y - SHEET.houseY) < 90);
}

// Decide the call. Returns {shot, targetX, targetY, speed} in sheet pixels;
// main.js turns the target into a delivery angle with curl compensation.
export function chooseAiShot(state) {
  const { stones, aiTeam, hammer, stonesLeft, rng } = state;
  const mine = bestStone(stones, aiTeam);
  const theirs = bestStone(stones, 1 - aiTeam);
  const counting = scoreEnd(stones);
  const iCount = counting.team === aiTeam;
  const lastRock = stonesLeft === 1;
  const centreGuard = guards(stones).find((g) => Math.abs(g.y - SHEET.houseY) < 34);

  if (theirs && distToButton(theirs) < 60 && !iCount) {
    // Their stone sits shot: hit it, harder if it is buried behind a guard.
    if (centreGuard && centreGuard.team !== aiTeam && rng() < 0.45) {
      return { shot: 'peel', tx: centreGuard.x, ty: centreGuard.y, speed: 600 };
    }
    return { shot: lastRock && hammer === aiTeam ? 'takeout' : 'takeout', tx: theirs.x, ty: theirs.y, speed: 548 };
  }
  if (iCount && mine && distToButton(mine) < 70 && stonesLeft > 2) {
    // Counting: protect it with a guard, or freeze if they are close behind.
    if (theirs && distToButton(theirs) < 95 && rng() < 0.5) {
      return { shot: 'freeze', tx: theirs.x - 30, ty: theirs.y, speed: 372 };
    }
    return { shot: 'guard', tx: SHEET.houseX - 205, ty: SHEET.houseY + (rng() - 0.5) * 40, speed: 304 };
  }
  const myGuard = guards(stones).find((g) => g.team === aiTeam && Math.abs(g.y - SHEET.houseY) < 40);
  if (myGuard && rng() < 0.4) {
    return { shot: 'raise', tx: myGuard.x, ty: myGuard.y, speed: 440 };
  }
  if (lastRock && hammer !== aiTeam && iCount) {
    // Without hammer and counting: guard the shot stone and steal.
    return { shot: 'guard', tx: SHEET.houseX - 190, ty: SHEET.houseY, speed: 310 };
  }
  // Default: draw to the button, shaded to the open side of the house.
  const shade = theirs ? (theirs.y > SHEET.houseY ? -34 : 34) : (rng() - 0.5) * 50;
  return { shot: 'draw', tx: SHEET.houseX + 6, ty: SHEET.houseY + shade, speed: 368 };
}

// Turn a target into angle+speed, compensating for the curl the ice will add
// and adding the skip's execution error.
export function aimAt(target, ice, errorPx, rng) {
  const dx = target.tx - SHEET.hackX;
  const dy = target.ty - SHEET.houseY;
  const curlDir = dy >= 0 ? 1 : -1;
  // Aim off the line by roughly the curl the stone will take on this ice.
  const curlOffset = 22 * ice.curl * (target.speed / 368);
  const aimY = target.ty - curlDir * curlOffset + (rng() - 0.5) * 2 * errorPx;
  const angle = Math.atan2(aimY - SHEET.houseY, dx);
  const speed = target.speed * Math.sqrt(ice.friction / 124) * (1 + (rng() - 0.5) * errorPx / 220);
  return { angle, speed, curlDir };
}
