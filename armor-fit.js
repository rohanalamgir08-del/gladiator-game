// One armor drawing for all five builds.
//
// The bodies in the fitting room are a single Athletic painting, stretched by
// the numbers in BUILDS. Armor painted over that same Athletic body can follow
// it through the very same stretch, so each set is drawn once, not five times,
// and the fighter underneath never changes.
const ArmorFit = (() => {
 const W = 384, H = 648, SHIFT = 70, CENTER = 121.5;
 const BUILDS = {
  // neck, chest, waist, hips, arm, hand, thigh, knee, calf, ankle, foot, stance, height
  athletic: [1,1,1,1,1,1,1,1,1,1,1,1,1],
  lean: [.95,.91,.86,.90,.88,.94,.88,.92,.86,.94,.96,.94,1],
  muscular: [1.09,1.18,1.04,1.09,1.23,1.14,1.18,1.10,1.21,1.09,1.12,1.09,1],
  stocky: [1.14,1.20,1.26,1.19,1.24,1.24,1.21,1.19,1.29,1.23,1.21,1.17,.925],
  massive: [1.35,1.49,1.35,1.34,1.52,1.52,1.36,1.32,1.48,1.34,1.37,1.34,1.014]
 };
 // What part of the body a piece hangs on. Every new piece needs one of these.
 const REGIONS = ['torso', 'arm', 'leg'];
 function curve(y, pts) {
  for (let n = 1; n < pts.length; n++) {
   const [a, b] = pts[n - 1], [c, e] = pts[n];
   if (y <= c) return b + (e - b) * Math.max(0, (y - a) / (c - a));
  }
  return pts.at(-1)[1];
 }
 // For every pixel of the finished picture: which pixel of the Athletic
 // drawing belongs there (-1 for none).
 const maps = new Map();
 function map(build, region) {
  const key = build + region;
  if (maps.has(key)) return maps.get(key);
  if (!BUILDS[build] || !REGIONS.includes(region)) throw new Error('No such fit: ' + key);
  const [neck, chest, waist, hip, arm, hand, thigh, knee, calf, ankle, foot, stance, height] = BUILDS[build];
  const out = new Int32Array(W * H).fill(-1);
  // The shorter builds have empty rows above the crest of the helmet.
  for (let row = Math.max(0, Math.ceil(635-517*height-118)); row < H; row++) {
   const y = Math.round(curve(row, [[Math.max(0, 635-517*height-118), 0], [635-517*height, 118], [635-68*foot, 567], [635, 635], [648, 648]]));
   const torso = curve(y, [[98,1],[121,neck],[150,chest],[191,chest],[250,waist],[286,waist],[318,hip],[370,hip]]);
   const leg = curve(y, [[350,hip],[391,thigh],[438,knee],[488,calf],[509,calf],[550,ankle],[598,foot]]);
   const legMix = Math.min(1, Math.max(0, (y - 346) / 75));
   const armMix = Math.min(1, Math.max(0, (y - 197) / 45));
   const armWidth = arm + (hand - arm) * curve(y, [[293,0],[320,1]]);
   const reach = curve(y, [[195,chest],[255,Math.max(arm,waist)],[325,Math.max(hip,arm)]]);
   const radius = curve(y, [[196,77],[237,84],[265,90],[316,100],[380,100]]);
   const wrist = Math.round(curve(y, [[0,0],[243,243],[318,318],[318+48*hand,366],[420,420],[648,648]]));
   for (let x = 0; x < W; x++) {
    const dx = x - 191.5, sign = Math.sign(dx), a = Math.abs(dx);
    let u = a / torso, v = y;
    if (region === 'arm') {
     u += (radius + (a - radius * reach) / armWidth - u) * armMix;
     if (y >= 197) v = wrist;
     if (u < 0) continue;
    } else {
     // Keep a buckle or medallion round; only the strap beside it stretches.
     if (y >= 256 && y <= 285 && a < 48) u = a <= 17 ? a : 17 + (a-17) * (48/torso-17) / 31;
     if (region === 'leg' && y >= 346) {
      const pivot = sign < 0 ? 55 : 49;
      u += (pivot + (a - pivot * stance) / leg - u) * legMix;
     }
    }
    const col = Math.round(CENTER + sign * u) + SHIFT;
    if (col >= 0 && col < W && v < H) out[W * row + x] = W * v + col;
   }
  }
  maps.set(key, out);
  return out;
 }
 // data: RGBA bytes of a 384 x 648 layer painted on the Athletic body.
 function fit(data, build, region) {
  const m = map(build, region), out = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < m.length; i++) {
   const j = m[i] * 4;
   if (j >= 0 && data[j + 3]) for (let k = 0; k < 4; k++) out[i * 4 + k] = data[j + k];
  }
  return out;
 }
 return {W, H, BUILDS, REGIONS, map, fit};
})();
if (typeof module !== 'undefined') module.exports = ArmorFit;
