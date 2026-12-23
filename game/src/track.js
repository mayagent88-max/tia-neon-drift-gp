// Track builder: curves, hills, start grid, item boxes, boost pads, shortcuts, scenery.
import { SEG_LEN, RUMBLE } from "./config.js";

const LENGTH = { NONE: 0, SHORT: 25, MEDIUM: 50, LONG: 100 };
const CURVE = { NONE: 0, EASY: 2, MEDIUM: 4, HARD: 6 };
const HILL = { NONE: 0, LOW: 20, MEDIUM: 40, HIGH: 60 };

export function buildTrack(trackIndex = 0) {
  const segments = [];
  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n, curve,
      p1: { world: { y: lastY(), z: n * SEG_LEN }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
      sprites: [], karts: [], itemBox: null, boostPad: 0, slick: false, shortcut: false,
      color: Math.floor(n / RUMBLE) % 2,
      fog: 0, clip: 0, looped: false,
    });
  };
  const lastY = () => segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
  const addRoad = (enter, hold, leave, curve, y) => {
    const startY = lastY(), endY = startY + (y || 0) * SEG_LEN, total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(curve * n / enter, startY + (endY - startY) * (n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, startY + (endY - startY) * ((enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(curve * (1 - n / leave), startY + (endY - startY) * ((enter + hold + n) / total));
  };
  const straight = (n = LENGTH.MEDIUM) => addRoad(n, n, n, CURVE.NONE, HILL.NONE);
  const hill = (n, h) => addRoad(n, n, n, CURVE.NONE, h);
  const curve = (n, c, h) => addRoad(n, n, n, c, h);
  const sCurves = () => {
    addRoad(LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, -CURVE.EASY, HILL.NONE);
    addRoad(LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, CURVE.MEDIUM, HILL.MEDIUM);
    addRoad(LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, CURVE.EASY, -HILL.LOW);
    addRoad(LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, -CURVE.EASY, HILL.MEDIUM);
    addRoad(LENGTH.MEDIUM, LENGTH.MEDIUM, LENGTH.MEDIUM, -CURVE.MEDIUM, -HILL.MEDIUM);
  };

  if (trackIndex === 0) {
    straight(LENGTH.SHORT); curve(LENGTH.MEDIUM, CURVE.EASY, HILL.LOW); sCurves();
    curve(LENGTH.LONG, CURVE.MEDIUM, HILL.MEDIUM); straight(LENGTH.MEDIUM);
    curve(LENGTH.MEDIUM, -CURVE.HARD, HILL.NONE); hill(LENGTH.MEDIUM, HILL.HIGH);
    curve(LENGTH.MEDIUM, CURVE.HARD, -HILL.MEDIUM); sCurves();
    curve(LENGTH.LONG, -CURVE.MEDIUM, HILL.LOW); straight(LENGTH.SHORT);
  } else if (trackIndex === 1) {
    straight(LENGTH.SHORT); hill(LENGTH.LONG, HILL.HIGH); curve(LENGTH.MEDIUM, -CURVE.MEDIUM, HILL.NONE);
    sCurves(); curve(LENGTH.LONG, CURVE.HARD, -HILL.HIGH); straight(LENGTH.SHORT);
    curve(LENGTH.MEDIUM, CURVE.MEDIUM, HILL.MEDIUM); curve(LENGTH.MEDIUM, -CURVE.HARD, HILL.LOW);
    hill(LENGTH.MEDIUM, -HILL.MEDIUM); sCurves(); straight(LENGTH.SHORT);
  } else {
    straight(LENGTH.SHORT); curve(LENGTH.LONG, CURVE.HARD, HILL.NONE); hill(LENGTH.MEDIUM, HILL.MEDIUM);
    curve(LENGTH.MEDIUM, -CURVE.EASY, -HILL.LOW); sCurves();
    curve(LENGTH.LONG, -CURVE.MEDIUM, HILL.HIGH); straight(LENGTH.MEDIUM);
    curve(LENGTH.MEDIUM, CURVE.HARD, -HILL.HIGH); curve(LENGTH.MEDIUM, -CURVE.MEDIUM, HILL.NONE);
    sCurves(); straight(LENGTH.SHORT);
  }
  // flatten back to start height for a clean loop
  const dy = -lastY() / 25;
  for (let n = 0; n < 25; n++) addSegment(0, lastY() + dy);

  const total = segments.length, trackLength = total * SEG_LEN;
  const segAt = (z) => segments[Math.floor(z / SEG_LEN) % total];

  // scenery: palms/pines/cacti, billboards, grandstands, arches
  const kinds = trackIndex === 1 ? ["pine", "pine", "sign", "stand"] : trackIndex === 2 ? ["cactus", "rock", "sign", "stand"] : ["palm", "palm", "sign", "stand"];
  for (let n = 10; n < total; n += 4 + (n % 3)) {
    const seg = segments[n];
    seg.sprites.push({ kind: kinds[n % kinds.length], offset: (n % 2 ? 1 : -1) * (2.2 + (n % 5) * 0.35) });
    if (n % 17 === 0) seg.sprites.push({ kind: "arch", offset: 0 });
    if (n % 23 === 0) seg.sprites.push({ kind: kinds[(n + 1) % kinds.length], offset: (n % 2 ? -1 : 1) * 3.1 });
  }
  // item boxes in rows of three, boost pads, a shortcut ribbon on the inside of hard curves
  for (let n = 60; n < total - 30; n += 90) {
    for (const off of [-0.55, 0, 0.55]) segments[n].itemBox = segments[n].itemBox || [];
    segments[n].itemBox = [-0.55, 0, 0.55].map((offset) => ({ offset, taken: 0 }));
  }
  for (let n = 120; n < total - 30; n += 170) segments[n].boostPad = (n % 2 ? -0.45 : 0.45);
  let shortcutCount = 0;
  for (let n = 40; n < total - 40; n++) {
    if (Math.abs(segments[n].curve) >= 5 && shortcutCount < 60) { segments[n].shortcut = true; shortcutCount++; }
  }
  // start/finish gantry + grid paint
  segments[2].sprites.push({ kind: "gantry", offset: 0 });
  return { segments, total, trackLength, segAt };
}
export const increase = (start, inc, max) => { let r = start + inc; while (r >= max) r -= max; while (r < 0) r += max; return r; };
