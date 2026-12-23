// NEON DRIFT GP — original kart racer. Race tuning, karts, tracks and items.
export const W = 1280, H = 800;
export const SEG_LEN = 200, RUMBLE = 3, ROAD_W = 2100, LANES = 3;
export const CAM_H = 1150, CAM_DEPTH = 0.84, DRAW_DIST = 180, FOG_DENSITY = 5;
export const MAX_SPEED = SEG_LEN * 60;
export const LAPS_TOTAL = 3;
export const RACERS = [
  { name: "YOU",    color: "#ff2e9a", accent: "#ffe14d", skill: 1.00, aggression: 0.5 },
  { name: "VOLT",   color: "#00d4ff", accent: "#ffffff", skill: 0.965, aggression: 0.8 },
  { name: "MANGO",  color: "#ff9f1a", accent: "#7a2d00", skill: 0.955, aggression: 0.6 },
  { name: "MINT",   color: "#2ee66b", accent: "#063d1e", skill: 0.945, aggression: 0.4 },
  { name: "GRAPE",  color: "#9b5cff", accent: "#ffe14d", skill: 0.935, aggression: 0.7 },
  { name: "CORAL",  color: "#ff5a5a", accent: "#ffffff", skill: 0.925, aggression: 0.9 },
  { name: "SKY",    color: "#4da3ff", accent: "#ff2e9a", skill: 0.915, aggression: 0.3 },
  { name: "LEMON",  color: "#ffe14d", accent: "#ff5a5a", skill: 0.905, aggression: 0.5 },
];
export const TRACKS = [
  { id: "sunset", name: "SUNSET CIRCUIT", sky: ["#2a1060", "#ff2e9a", "#ffb347"], fog: "#ff7ab0",
    grass: ["#1d7a4f", "#17663f"], road: ["#3a3a4a", "#343442"], rumble: ["#ffffff", "#ff2e9a"], hill: "#5b2a86", sun: "#ffe14d" },
  { id: "frost", name: "FROST PEAK GP", sky: ["#0b2a5e", "#4da3ff", "#cfefff"], fog: "#bfe6ff",
    grass: ["#eaf6ff", "#d7ecff"], road: ["#46506b", "#3d4763"], rumble: ["#ffffff", "#00d4ff"], hill: "#8fb8dd", sun: "#ffffff" },
  { id: "canyon", name: "EMBER CANYON", sky: ["#3d0c02", "#c33d00", "#ffb347"], fog: "#ff9a5c",
    grass: ["#b0622a", "#9a5322"], road: ["#4a3a34", "#42332e"], rumble: ["#ffe14d", "#c33d00"], hill: "#7a3418", sun: "#ffd23f" },
];
export const ITEMS = {
  rocket: { label: "ROCKET", icon: "🚀", desc: "Homes to the kart ahead — spin them once!" },
  shield: { label: "SHIELD", icon: "🛡", desc: "Blocks one hit, glows while active" },
  turbo:  { label: "TURBO",  icon: "⚡", desc: "Big boost flame, off-road proof" },
  banana: { label: "SLICK",  icon: "🍌", desc: "Drop a slick behind you" },
  star:   { label: "STAR",   icon: "★",  desc: "Invincible + fast, bump rivals aside" },
  magnet: { label: "MAGNET", icon: "🧲", desc: "Pulls you toward the racing line + boost" },
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = w1 * pct / 2, h2 = w2 * pct / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};
export const fmtTime = (t) => {
  if (!isFinite(t)) return "--:--.-";
  const m = Math.floor(t / 60), s = t - m * 60;
  return m + ":" + (s < 10 ? "0" : "") + s.toFixed(1);
};
export const ordinal = (n) => n + (["th","st","nd","rd"][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4)] || "th");
