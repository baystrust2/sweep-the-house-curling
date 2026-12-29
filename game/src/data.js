// data.js — the bonspiel world: 16 clubs with named skips, 4 ice sheets,
// 6 shot calls, 12 practice drills and 5 ways to play. Every count in the
// entry title is a list in this file, and every list is playable.
export const CLUBS = [
  { name: 'Aurora Vale', skip: 'Maren Holt', rating: 92, style: 'Draw artist', color: '#e33f4e' },
  { name: 'Kestrel Bay', skip: 'Jonas Pruitt', rating: 89, style: 'Takeout hunter', color: '#f2b134' },
  { name: 'Northlight', skip: 'Sanna Vik', rating: 88, style: 'Ice reader', color: '#3fa7d6' },
  { name: 'Granite Row', skip: 'Pete Alder', rating: 86, style: 'Guard builder', color: '#8d99ae' },
  { name: 'Frostharbour', skip: 'Lena Marsh', rating: 85, style: 'Freeze touch', color: '#59c2a5' },
  { name: 'Copperline', skip: 'Ruth Calloway', rating: 84, style: 'Angle player', color: '#d97742' },
  { name: 'Wintermere', skip: 'Ivo Sandell', rating: 83, style: 'Weight master', color: '#7c6bd9' },
  { name: 'Halloway', skip: 'Beth Corrigan', rating: 82, style: 'Hammer thief', color: '#e56b9f' },
  { name: 'Stonebridge', skip: 'Omar Haddad', rating: 81, style: 'Peel specialist', color: '#4caf7d' },
  { name: 'Pinehollow', skip: 'Grete Nilsen', rating: 80, style: 'Quiet draw', color: '#2e7d6b' },
  { name: 'Vermilion', skip: 'Caleb Rook', rating: 79, style: 'Big weight', color: '#c0392b' },
  { name: 'Saltmarsh', skip: 'Ana Beltran', rating: 78, style: 'Raise crafter', color: '#16a3a3' },
  { name: 'Ironquay', skip: 'Dmitri Volkov', rating: 77, style: 'Hit and roll', color: '#5d6d7e' },
  { name: 'Mossgate', skip: 'Fiona Lark', rating: 76, style: 'Corner guard', color: '#7fb069' },
  { name: 'Tidewater', skip: 'Sam Okafor', rating: 75, style: 'Come-around', color: '#277da1' },
  { name: 'Emberfall', skip: 'Noah Lindqvist', rating: 74, style: 'Last-rock nerve', color: '#f3722c' },
];

export const ICE_SHEETS = [
  { name: 'Keen Championship', friction: 102, curl: 1.25, note: 'fast, big curl' },
  { name: 'Club Standard', friction: 124, curl: 1.0, note: 'true club ice' },
  { name: 'Heavy Morning', friction: 150, curl: 0.8, note: 'slow, needs weight' },
  { name: 'Frosty Late Draw', friction: 138, curl: 1.4, note: 'frost grabs late' },
];

export const SHOT_CALLS = [
  { id: 'draw', name: 'Draw', key: '1', weight: 0.57, blurb: 'slide to the button' },
  { id: 'guard', name: 'Guard', key: '2', weight: 0.40, blurb: 'park in front of the house' },
  { id: 'takeout', name: 'Takeout', key: '3', weight: 0.82, blurb: 'remove their best stone' },
  { id: 'freeze', name: 'Freeze', key: '4', weight: 0.59, blurb: 'stop touching their stone' },
  { id: 'raise', name: 'Raise', key: '5', weight: 0.66, blurb: 'tap your guard into the house' },
  { id: 'peel', name: 'Peel', key: '6', weight: 0.95, blurb: 'blast guard and shooter out' },
];

export const DRILLS = [
  { name: 'Button Draw', goal: 'finish within the 4-foot', shot: 'draw' },
  { name: 'Corner Guard', goal: 'guard the side of the house', shot: 'guard' },
  { name: 'Open Takeout', goal: 'remove the shot stone', shot: 'takeout' },
  { name: 'Freeze Touch', goal: 'stop frozen to their stone', shot: 'freeze' },
  { name: 'Raise the Guard', goal: 'tap your guard to the button', shot: 'raise' },
  { name: 'Peel the Guard', goal: 'clear the centre guard', shot: 'peel' },
  { name: 'Come-Around', goal: 'curl behind the guard', shot: 'draw' },
  { name: 'Hit and Roll', goal: 'take out and roll to cover', shot: 'takeout' },
  { name: 'Hammer Draw', goal: 'last rock for two', shot: 'draw' },
  { name: 'Steal Defence', goal: 'guard with hammer against you', shot: 'guard' },
  { name: 'Double Trouble', goal: 'remove both counting stones', shot: 'takeout' },
  { name: 'Blank the End', goal: 'clear the house, keep hammer', shot: 'peel' },
];

export const MODES = [
  { id: 'cup', name: 'Bonspiel Cup', ends: 8, stones: 8, blurb: '16 clubs, knockout bracket' },
  { id: 'league', name: 'League Season', ends: 10, stones: 8, blurb: '16-club table, 15 rounds' },
  { id: 'doubles', name: 'Mixed Doubles', ends: 8, stones: 5, blurb: '5 stones, pre-placed pair' },
  { id: 'skins', name: 'Skins', ends: 8, stones: 8, blurb: 'win the end, bank the skin' },
  { id: 'drills', name: 'Practice Drills', ends: 1, stones: 4, blurb: '12 set-piece challenges' },
];

export const DIFFICULTIES = [
  { name: 'Club Night', error: 26 },
  { name: 'Regional', error: 17 },
  { name: 'National', error: 11 },
  { name: 'World Skip', error: 6 },
];

export const SHEET = { x: 36, y: 104, w: 828, h: 512, houseX: 706, houseY: 360, hackX: 118 };
export const RINGS = [112, 76, 40, 15];
