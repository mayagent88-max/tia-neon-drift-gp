// NEON DRIFT GP — pseudo-3D kart racer: grid start, drift-boost, comeback items, 3 laps, podium.
import { W, H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, FOG_DENSITY, MAX_SPEED, LAPS_TOTAL,
  RACERS, TRACKS, ITEMS, clamp, lerp, overlap, fmtTime, ordinal } from "./config.js";
import { buildTrack, increase } from "./track.js";
import { drawKart, drawScenery, roundRect } from "./kartArt.js";
import { initAudio, engineSound, sfx, toggleMute } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const shot = new URLSearchParams(location.search).get("shot");

let trackIndex = 0, track = buildTrack(0);
let state = "title"; // title | countdown | race | finish
let position = 0, playerX = 0, speed = 0, skyOffset = 0, hillOffset = 0;
let raceTime = 0, lap = 1, lapStart = 0, bestLap = Infinity, lastLap = 0, countdown = 0, countStep = 4;
let drift = 0, driftDir = 0, boostTimer = 0, spinTimer = 0, shieldTimer = 0, starTimer = 0;
let heldItem = null, itemRoulette = 0, message = "", messageTimer = 0, paused = false;
let shake = 0, confetti = [], particles = [], rockets = [], finishedAt = 0, finalPlace = 0;
let selectedKart = 0, cupPoints = JSON.parse(localStorage.getItem("neonDriftCup") || "[0,0,0,0,0,0,0,0]");
let rivals = [];

const keys = {};
addEventListener("keydown", (e) => {
  keys[e.code] = true; initAudio();
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space"].includes(e.code)) e.preventDefault();
  if (e.code === "Enter" && state === "title") startRace();
  if (e.code === "Enter" && state === "finish") { trackIndex = (trackIndex + 1) % TRACKS.length; track = buildTrack(trackIndex); state = "title"; }
  if (e.code === "KeyP" && state === "race") paused = !paused;
  if (e.code === "KeyM") toggleMute();
  if (state === "title") {
    if (e.code === "ArrowLeft") selectedKart = (selectedKart + RACERS.length - 1) % RACERS.length;
    if (e.code === "ArrowRight") selectedKart = (selectedKart + 1) % RACERS.length;
    if (e.code === "ArrowUp") { trackIndex = (trackIndex + TRACKS.length - 1) % TRACKS.length; track = buildTrack(trackIndex); }
    if (e.code === "ArrowDown") { trackIndex = (trackIndex + 1) % TRACKS.length; track = buildTrack(trackIndex); }
  }
});
addEventListener("keyup", (e) => keys[e.code] = false);
canvas.addEventListener("pointerdown", () => { initAudio(); if (state === "title") startRace(); });

function resetRivals() {
  rivals = RACERS.map((r, i) => ({
    ...r, index: i, isPlayer: i === selectedKart,
    z: (7 - i) * SEG_LEN * 1.6, offset: (i % 2 ? 0.45 : -0.45),
    speed: 0, lap: 1, progress: 0, spin: 0, boost: 0, itemTimer: 6 + i * 2.5,
    finished: 0, wobble: Math.random() * 10,
  })).filter((r) => !r.isPlayer);
}
function startRace() {
  track = buildTrack(trackIndex);
  position = 0; playerX = -0.45; speed = 0; raceTime = 0; lap = 1; lapStart = 0;
  bestLap = Infinity; lastLap = 0; drift = 0; boostTimer = 0; spinTimer = 0;
  shieldTimer = 0; starTimer = 0; heldItem = null; rockets = []; confetti = []; particles = [];
  finishedAt = 0; resetRivals();
  state = "countdown"; countdown = 3.6; countStep = 4;
}
const playerSeg = () => track.segAt(position);
const playerProgress = () => (lap - 1) * track.trackLength + position;
function standings() {
  const all = rivals.map((r) => ({ name: r.name, color: r.color, progress: (r.lap - 1) * track.trackLength + r.z, isPlayer: false, finished: r.finished }));
  all.push({ name: RACERS[selectedKart].name === "YOU" ? "YOU" : RACERS[selectedKart].name, color: RACERS[selectedKart].color, progress: playerProgress(), isPlayer: true, finished: finishedAt });
  return all.sort((a, b) => (a.finished && b.finished) ? a.finished - b.finished : b.progress - a.progress);
}
const playerPlace = () => standings().findIndex((s) => s.isPlayer) + 1;
function say(text, dur = 2.2) { message = text; messageTimer = dur; }

function giveItem() {
  const place = playerPlace();
  // comeback weighting: trailing racers draw stronger items
  const pool = place <= 2 ? ["banana", "shield", "turbo", "magnet"]
    : place <= 5 ? ["rocket", "turbo", "shield", "magnet", "banana"]
    : ["star", "rocket", "turbo", "rocket", "magnet"];
  heldItem = pool[Math.floor(Math.random() * pool.length)];
  itemRoulette = 0.9; sfx.pickup();
  say(ITEMS[heldItem].icon + " " + ITEMS[heldItem].label + " — SPACE to use!");
}
function useItem() {
  if (!heldItem || itemRoulette > 0 || state !== "race") return;
  const item = heldItem; heldItem = null;
  if (item === "turbo") { boostTimer = Math.max(boostTimer, 2.6); sfx.boost(); say("⚡ TURBO!"); }
  if (item === "shield") { shieldTimer = 9; say("🛡 SHIELD UP!"); }
  if (item === "star") { starTimer = 7; boostTimer = Math.max(boostTimer, 7); sfx.boost(); say("★ STAR POWER!"); }
  if (item === "magnet") { boostTimer = Math.max(boostTimer, 1.8); playerX *= 0.25; sfx.boost(); say("🧲 MAGNET LINE!"); }
  if (item === "banana") {
    const seg = track.segAt(position - SEG_LEN * 2);
    seg.slick = playerX; seg.slickTimer = 25; say("🍌 SLICK DROPPED!");
  }
  if (item === "rocket") {
    const ahead = rivals.filter((r) => ((r.lap - 1) * track.trackLength + r.z) > playerProgress())
      .sort((a, b) => a.z - b.z)[0];
    rockets.push({ z: position + SEG_LEN * 2, offset: playerX, target: ahead || null, life: 6 });
    sfx.rocket(); say("🚀 ROCKET AWAY!");
  }
}
function hitPlayer(why) {
  if (starTimer > 0) { say("★ STAR SHRUGS IT OFF!"); return; }
  if (shieldTimer > 0) { shieldTimer = 0; say("🛡 SHIELD BLOCKED IT!"); sfx.hit(); return; }
  if (spinTimer > 0) return;
  spinTimer = 1.15; speed *= 0.25; boostTimer = 0; shake = 14; sfx.spin();
  say(why || "💥 SPIN OUT!");
}

function update(dt) {
  if (paused) return;
  messageTimer = Math.max(0, messageTimer - dt);
  itemRoulette = Math.max(0, itemRoulette - dt);
  shake = Math.max(0, shake - dt * 30);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 500 * dt; p.life -= dt; }
  particles = particles.filter((p) => p.life > 0);
  for (const c of confetti) { c.y += c.vy * dt; c.x += Math.sin(c.y * 0.02 + c.seed) * 60 * dt; c.rot += dt * 4; }
  confetti = confetti.filter((c) => c.y < H + 30);

  if (state === "countdown") {
    countdown -= dt;
    const step = Math.ceil(countdown);
    if (step !== countStep && step >= 0) { countStep = step; sfx.count(step === 0); }
    if (countdown <= 0) { state = "race"; say("GO! GO! GO!", 1.4); }
    return;
  }
  if (state !== "race") return;
  raceTime += dt;
  const seg = playerSeg();
  const speedRatio = speed / MAX_SPEED;
  const startPosition = position;
  const dx = dt * 2.1 * speedRatio;
  const centrifugal = 0.31;

  const left = keys.ArrowLeft || keys.KeyA, right = keys.ArrowRight || keys.KeyD;
  const up = keys.ArrowUp || keys.KeyW, down = keys.ArrowDown || keys.KeyS;
  const driftKey = keys.ShiftLeft || keys.ShiftRight;
  if (spinTimer > 0) { spinTimer -= dt; }
  else {
    if (left) playerX -= dx * (driftKey ? 1.55 : 1);
    if (right) playerX += dx * (driftKey ? 1.55 : 1);
    // drift: hold SHIFT through a turn to charge, release for mini-turbo
    if (driftKey && (left || right) && speedRatio > 0.42) {
      driftDir = left ? -1 : 1; drift = Math.min(2.4, drift + dt);
      if (Math.random() < 0.7) particles.push({ x: W / 2 + driftDir * 90, y: H - 95, vx: -driftDir * (60 + Math.random() * 120), vy: -40 - Math.random() * 80, life: 0.5, color: drift > 1.4 ? "#ff2e9a" : drift > 0.7 ? "#00d4ff" : "#ffffff", size: 5 + drift * 4 });
    } else if (drift > 0) {
      if (drift > 0.65) { boostTimer = Math.max(boostTimer, drift > 1.4 ? 2.2 : 1.2); sfx.boost(); say(drift > 1.4 ? "🔥 SUPER DRIFT BOOST!" : "💨 DRIFT BOOST!", 1.3); }
      drift = 0;
    }
  }
  playerX -= dx * speedRatio * seg.curve * centrifugal;
  if (keys.Space) useItem();

  const offRoad = Math.abs(playerX) > 1;
  const shortcut = seg.shortcut && Math.abs(playerX) > 1 && Math.abs(playerX) < 1.45 && Math.sign(playerX) === -Math.sign(seg.curve);
  const maxSpeed = boostTimer > 0 ? MAX_SPEED * 1.38 : MAX_SPEED;
  if (up || boostTimer > 0) speed += (boostTimer > 0 ? MAX_SPEED * 0.55 : MAX_SPEED * 0.34) * dt;
  else speed -= MAX_SPEED * 0.22 * dt;
  if (down) speed -= MAX_SPEED * 0.75 * dt;
  if (offRoad && !shortcut && boostTimer <= 0 && starTimer <= 0) speed -= MAX_SPEED * 0.85 * dt;
  if (shortcut && speedRatio > 0.5) { if (Math.random() < 0.12) say("✂ SHORTCUT LINE!", 0.9); }
  speed = clamp(speed, 0, maxSpeed);
  boostTimer = Math.max(0, boostTimer - dt);
  shieldTimer = Math.max(0, shieldTimer - dt);
  starTimer = Math.max(0, starTimer - dt);
  playerX = clamp(playerX, -2.4, 2.4);

  position = increase(position, dt * speed, track.trackLength);
  if (position < startPosition) { // crossed start/finish
    lastLap = raceTime - lapStart; lapStart = raceTime;
    if (lap >= 1 && lastLap > 5) bestLap = Math.min(bestLap, lastLap);
    lap++;
    if (lap > LAPS_TOTAL && !finishedAt) {
      finishedAt = raceTime; finalPlace = playerPlace(); state = "finish"; sfx.finish();
      const pts = [15, 12, 10, 8, 6, 4, 2, 1];
      standings().forEach((s, i) => { const idx = RACERS.findIndex((r) => r.name === s.name || (s.isPlayer && r === RACERS[selectedKart])); if (idx >= 0) cupPoints[idx] += pts[i] || 0; });
      localStorage.setItem("neonDriftCup", JSON.stringify(cupPoints));
      for (let i = 0; i < 160; i++) confetti.push({ x: Math.random() * W, y: -30 - Math.random() * 300, vy: 130 + Math.random() * 170, rot: Math.random() * 6, seed: Math.random() * 9, color: ["#ff2e9a","#00d4ff","#ffe14d","#2ee66b","#fff"][i % 5] });
    } else if (lap === LAPS_TOTAL) { say("🏁 FINAL LAP!", 2.4); sfx.lap(); }
    else { say("LAP " + lap + " / " + LAPS_TOTAL + "  •  " + fmtTime(lastLap), 2.2); sfx.lap(); }
  }

  // item boxes + boost pads + slicks
  if (seg.itemBox && !heldItem && itemRoulette <= 0) {
    for (const box of seg.itemBox) {
      if (box.taken <= 0 && overlap(playerX, 0.55, box.offset, 0.5, 1)) { box.taken = 6; giveItem(); break; }
    }
  }
  if (seg.boostPad && overlap(playerX, 0.6, seg.boostPad, 0.55, 1) && boostTimer < 0.4) {
    boostTimer = 1.5; sfx.boost(); say("▲ BOOST PAD!", 1.1);
  }
  if (seg.slick !== false && seg.slick !== undefined && seg.slickTimer > 0 && overlap(playerX, 0.5, seg.slick, 0.45, 1)) {
    seg.slickTimer = 0; hitPlayer("🍌 SLICK! SPIN OUT!");
  }
  for (const s of track.segments) {
    if (s.itemBox) for (const b of s.itemBox) b.taken = Math.max(0, b.taken - dt);
    if (s.slickTimer > 0) s.slickTimer -= dt;
  }

  // rivals: racing line, rubber-banding, items, spins
  for (const r of rivals) {
    const rSeg = track.segAt(r.z);
    const rubber = clamp((playerProgress() - ((r.lap - 1) * track.trackLength + r.z)) / 90000, -0.035, 0.045);
    let target = MAX_SPEED * (r.skill + rubber) * (1 - Math.min(0.32, Math.abs(rSeg.curve) * 0.038));
    if (r.boost > 0) { target = MAX_SPEED * 1.3; r.boost -= dt; }
    if (r.spin > 0) { r.spin -= dt; target = MAX_SPEED * 0.18; }
    r.speed += clamp(target - r.speed, -MAX_SPEED * dt * 0.8, MAX_SPEED * dt * 0.3);
    const oldZ = r.z;
    r.z = increase(r.z, dt * r.speed, track.trackLength);
    if (r.z < oldZ) { r.lap++; if (r.lap > LAPS_TOTAL && !r.finished) r.finished = raceTime; }
    const line = clamp(-rSeg.curve * 0.09, -0.62, 0.62) + Math.sin(raceTime * 0.7 + r.wobble) * 0.16;
    r.offset += clamp(line - r.offset, -dt * 0.9, dt * 0.9);
    r.itemTimer -= dt;
    if (r.itemTimer <= 0 && !r.finished) {
      r.itemTimer = 7 + Math.random() * 8;
      const roll = Math.random();
      if (roll < 0.4) r.boost = 1.8;
      else if (roll < 0.55 && Math.random() < r.aggression) {
        // rival rocket at whoever is just ahead of them (maybe you)
        const myProg = (r.lap - 1) * track.trackLength + r.z;
        if (playerProgress() > myProg && playerProgress() - myProg < 26000) { hitPlayer("🚀 " + r.name + "'S ROCKET HIT YOU!"); }
      } else if (roll < 0.65) {
        const s2 = track.segAt(r.z - SEG_LEN * 2); s2.slick = r.offset; s2.slickTimer = 22;
      }
    }
    // kart-to-kart contact with player
    if (Math.abs(((r.lap - lap) * track.trackLength) + r.z - position) < SEG_LEN * 1.1 && overlap(playerX, 0.62, r.offset, 0.62, 0.85)) {
      if (starTimer > 0 && r.spin <= 0) { r.spin = 1.2; r.speed *= 0.3; say("★ BUMPED " + r.name + "!", 1.2); sfx.hit(); }
      else if (speed > r.speed * 1.12) { speed = r.speed * 0.94; shake = Math.max(shake, 6); sfx.hit(); }
    }
  }
  // rockets fly forward
  for (const rk of rockets) {
    rk.z = increase(rk.z, dt * MAX_SPEED * 1.65, track.trackLength); rk.life -= dt;
    if (rk.target && rk.target.spin <= 0) {
      rk.offset += clamp(rk.target.offset - rk.offset, -dt * 2.2, dt * 2.2);
      const dz = Math.abs(rk.z - rk.target.z);
      if (dz < SEG_LEN * 1.2 || rk.life < 4.2 && dz < SEG_LEN * 4) {
        rk.target.spin = 1.25; rk.target.speed *= 0.25; rk.life = 0;
        say("🚀 DIRECT HIT ON " + rk.target.name + "!", 1.8); sfx.hit();
        for (let i = 0; i < 26; i++) particles.push({ x: W / 2 + (Math.random() - 0.5) * 260, y: H * 0.45 + (Math.random() - 0.5) * 90, vx: (Math.random() - 0.5) * 320, vy: -Math.random() * 220, life: 0.7, color: "#ffb347", size: 6 });
      }
    }
  }
  rockets = rockets.filter((r) => r.life > 0);
  skyOffset = increase(skyOffset, 0.001 * seg.curve * (position - startPosition) / SEG_LEN, 1);
  hillOffset = increase(hillOffset, 0.002 * seg.curve * (position - startPosition) / SEG_LEN, 1);
  engineSound(speedRatio, boostTimer > 0, drift > 0);
}

// ---------- rendering ----------
function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}
function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4); ctx.closePath(); ctx.fill();
}
function renderRoad() {
  const t = TRACKS[trackIndex];
  const baseSeg = playerSeg();
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerY = lerp(baseSeg.p1.world.y, baseSeg.p2.world.y, basePct);
  let maxY = H, x = 0, dx = -(baseSeg.curve * basePct);
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  // sky, sun, hills, city silhouette
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  sky.addColorStop(0, t.sky[0]); sky.addColorStop(0.55, t.sky[1]); sky.addColorStop(1, t.sky[2]);
  ctx.fillStyle = sky; ctx.fillRect(-20, -20, W + 40, H * 0.66);
  ctx.fillStyle = t.sun;
  ctx.beginPath(); ctx.arc(W * 0.78 - skyOffset * 300, H * 0.3, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.85)";
  for (let i = 0; i < 26; i++) { const sx = ((i * 173 + 60) % W), sy = 26 + (i * 47) % 190; ctx.fillRect(sx, sy, 3, 3); }
  ctx.fillStyle = t.hill;
  ctx.beginPath(); ctx.moveTo(-20, H * 0.62);
  for (let i = 0; i <= 16; i++) ctx.lineTo(i * W / 16, H * 0.62 - 60 - Math.abs(Math.sin(i * 1.7 + hillOffset * 9)) * 150);
  ctx.lineTo(W + 20, H * 0.62); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(10,6,32,.75)";
  for (let i = 0; i < 18; i++) {
    const bw = 52 + (i % 4) * 22, bh = 60 + ((i * 37) % 120);
    const bx = ((i * 97 - hillOffset * 1400) % (W + 160) + W + 160) % (W + 160) - 80;
    ctx.fillRect(bx, H * 0.62 - bh, bw, bh);
    ctx.fillStyle = "#ffe14d";
    for (let wy = 0; wy < bh - 16; wy += 18) if ((i + wy) % 3) ctx.fillRect(bx + 8 + (wy % 24), H * 0.62 - bh + 10 + wy, 7, 9);
    ctx.fillStyle = "rgba(10,6,32,.75)";
  }

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.total];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.exp(-FOG_DENSITY * (n / DRAW_DIST) * (n / DRAW_DIST));
    seg.clip = maxY;
    project(seg.p1, playerX * ROAD_W - x, playerY + CAM_H, position - (seg.looped ? track.trackLength : 0));
    project(seg.p2, playerX * ROAD_W - x - dx, playerY + CAM_H, position - (seg.looped ? track.trackLength : 0));
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    const c = seg.color;
    const isStart = seg.index < 4;
    ctx.fillStyle = t.grass[c]; ctx.fillRect(-20, seg.p2.screen.y, W + 40, seg.p1.screen.y - seg.p2.screen.y);
    const r1 = seg.p1.screen.w / 7, r2 = seg.p2.screen.w / 7;
    const l1 = seg.p1.screen.w / 42, l2 = seg.p2.screen.w / 42;
    polygon(seg.p1.screen.x - seg.p1.screen.w - r1, seg.p1.screen.y, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y,
      seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w - r2, seg.p2.screen.y, t.rumble[c]);
    polygon(seg.p1.screen.x + seg.p1.screen.w + r1, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y,
      seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x + seg.p2.screen.w + r2, seg.p2.screen.y, t.rumble[c]);
    polygon(seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y,
      seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y,
      isStart ? (c ? "#f4f4f4" : "#191924") : t.road[c]);
    if (seg.shortcut) { // golden shortcut ribbon on the inside shoulder
      const side = seg.curve > 0 ? -1 : 1;
      polygon(seg.p1.screen.x + side * seg.p1.screen.w, seg.p1.screen.y, seg.p1.screen.x + side * seg.p1.screen.w * 1.42, seg.p1.screen.y,
        seg.p2.screen.x + side * seg.p2.screen.w * 1.42, seg.p2.screen.y, seg.p2.screen.x + side * seg.p2.screen.w, seg.p2.screen.y,
        c ? "#ffd23f" : "#ffb347");
    }
    if (c === 0 && !isStart) {
      for (const laneX of [-1 / 3, 1 / 3]) {
        polygon(seg.p1.screen.x + laneX * seg.p1.screen.w - l1 / 2, seg.p1.screen.y, seg.p1.screen.x + laneX * seg.p1.screen.w + l1 / 2, seg.p1.screen.y,
          seg.p2.screen.x + laneX * seg.p2.screen.w + l2 / 2, seg.p2.screen.y, seg.p2.screen.x + laneX * seg.p2.screen.w - l2 / 2, seg.p2.screen.y, "#ffffff");
      }
    }
    if (seg.boostPad) {
      const bx = seg.p1.screen.x + seg.boostPad * seg.p1.screen.w, bw = seg.p1.screen.w * 0.34;
      ctx.fillStyle = "#00d4ff";
      ctx.beginPath(); ctx.moveTo(bx - bw / 2, seg.p1.screen.y); ctx.lineTo(bx, seg.p2.screen.y); ctx.lineTo(bx + bw / 2, seg.p1.screen.y); ctx.closePath(); ctx.fill();
    }
    if (seg.slickTimer > 0 && seg.slick !== undefined && seg.slick !== false) {
      const bx = seg.p1.screen.x + seg.slick * seg.p1.screen.w;
      ctx.fillStyle = "#ffe14d"; ctx.beginPath();
      ctx.ellipse(bx, seg.p1.screen.y, seg.p1.screen.w * 0.14, Math.max(2, seg.p1.screen.w * 0.045), 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#7a4a00"; ctx.font = `900 ${Math.max(8, seg.p1.screen.w * 0.09)}px Arial`; ctx.textAlign = "center";
      ctx.fillText("🍌", bx, seg.p1.screen.y);
    }
    maxY = seg.p1.screen.y;
  }
  // sprites, item boxes, rival karts, rockets — far to near
  for (let n = DRAW_DIST - 1; n >= 0; n--) {
    const seg = track.segments[(baseSeg.index + n) % track.total];
    for (const spr of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const sx = seg.p1.screen.x + scale * spr.offset * ROAD_W * W / 2;
      const sy = seg.p1.screen.y;
      if (sy > seg.clip + 4 && spr.kind !== "arch" && spr.kind !== "gantry") continue;
      drawScenery(ctx, spr.kind, sx, sy, clamp(scale * 1500, 0.01, 2.2), TRACKS[trackIndex]);
    }
    if (seg.itemBox) for (const box of seg.itemBox) {
      if (box.taken > 0) continue;
      const scale = seg.p1.screen.scale;
      const bx = seg.p1.screen.x + scale * box.offset * ROAD_W * W / 2;
      const size = clamp(scale * W * 0.55, 4, 110);
      const bob = Math.sin(raceTime * 4 + box.offset * 5) * size * 0.12;
      ctx.save(); ctx.translate(bx, seg.p1.screen.y - size * 0.9 + bob); ctx.rotate(Math.sin(raceTime * 2.4) * 0.18);
      const g = ctx.createLinearGradient(-size / 2, -size / 2, size / 2, size / 2);
      g.addColorStop(0, "#00d4ff"); g.addColorStop(0.5, "#ff2e9a"); g.addColorStop(1, "#ffe14d");
      ctx.fillStyle = g; roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.18); ctx.fill();
      ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(1, size * 0.06); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.font = `900 ${size * 0.72}px Arial`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("?", 0, size * 0.04);
      ctx.restore();
    }
    for (const r of rivals) {
      const rSeg = track.segAt(r.z);
      if (rSeg !== seg) continue;
      const scale = seg.p1.screen.scale;
      const kx = seg.p1.screen.x + scale * r.offset * ROAD_W * W / 2;
      const kScale = clamp(scale * 980, 0.02, 1.25);
      if (kScale < 0.045) continue;
      drawKart(ctx, kx, seg.p1.screen.y, kScale, r, {
        number: r.index + 1, boost: r.boost > 0, spin: r.spin > 0 ? Math.sin(raceTime * 22) * 0.7 : 0,
        label: kScale > 0.16 ? r.name : null,
      });
    }
    for (const rk of rockets) {
      if (track.segAt(rk.z) !== seg) continue;
      const scale = seg.p1.screen.scale;
      const rx = seg.p1.screen.x + scale * rk.offset * ROAD_W * W / 2;
      const rs = clamp(scale * W * 0.1, 3, 64);
      ctx.font = `${rs}px Arial`; ctx.textAlign = "center";
      ctx.fillText("🚀", rx, seg.p1.screen.y - rs * 0.7);
    }
  }
  ctx.restore();
  // fog wash
  const fog = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.62);
  fog.addColorStop(0, TRACKS[trackIndex].fog + "cc"); fog.addColorStop(1, TRACKS[trackIndex].fog + "00");
  ctx.fillStyle = fog; ctx.fillRect(0, H * 0.3, W, H * 0.34);
}

function drawPlayerKart() {
  const bounce = Math.sin(raceTime * 26) * (speed / MAX_SPEED) * 3;
  const lean = (keys.ArrowLeft || keys.KeyA ? -0.07 : keys.ArrowRight || keys.KeyD ? 0.07 : 0) + (drift > 0 ? driftDir * 0.13 : 0);
  drawKart(ctx, W / 2, H - 58 + bounce, 1.55, RACERS[selectedKart], {
    number: selectedKart + 1, boost: boostTimer > 0, lean,
    spin: spinTimer > 0 ? Math.sin(raceTime * 20) * 0.85 : 0,
    shield: shieldTimer > 0, star: starTimer > 0,
  });
  if (drift > 0.65) {
    ctx.fillStyle = drift > 1.4 ? "#ff2e9a" : "#00d4ff";
    ctx.font = "900 30px Arial"; ctx.textAlign = "center";
    ctx.fillText(drift > 1.4 ? "🔥 SUPER DRIFT — RELEASE!" : "💨 DRIFT CHARGED — RELEASE!", W / 2, H - 268);
  }
}

function panel(x, y, w, h, fill = "rgba(10,6,32,.72)") {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.stroke();
}
function text(str, x, y, size, color = "#fff", align = "left", weight = 900) {
  ctx.font = `${weight} ${size}px Arial`; ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, size / 9); ctx.strokeStyle = "rgba(0,0,0,.55)";
  ctx.strokeText(str, x, y); ctx.fillStyle = color; ctx.fillText(str, x, y);
}
function drawHUD() {
  const place = playerPlace();
  panel(24, 22, 250, 118);
  text(ordinal(place), 52, 66, 62, place === 1 ? "#ffe14d" : "#fff");
  text("/ 8", 150, 78, 30, "#cfc7ff");
  text("LAP " + Math.min(lap, LAPS_TOTAL) + " / " + LAPS_TOTAL, 52, 116, 30, "#00d4ff");
  panel(W - 284, 22, 260, 118);
  text(fmtTime(raceTime), W - 52, 58, 40, "#fff", "right");
  text("BEST " + fmtTime(bestLap), W - 52, 96, 24, "#2ee66b", "right");
  text(TRACKS[trackIndex].name, W - 52, 124, 19, "#ffb3d9", "right");
  // speedometer
  const kmh = Math.round(speed / MAX_SPEED * 148);
  panel(W - 254, H - 148, 230, 112);
  text(String(kmh), W - 150, H - 104, 58, boostTimer > 0 ? "#00d4ff" : "#fff", "center");
  text("km/h", W - 62, H - 88, 22, "#cfc7ff", "center");
  ctx.fillStyle = "rgba(255,255,255,.2)"; roundRect(ctx, W - 234, H - 62, 190, 14, 7); ctx.fill();
  ctx.fillStyle = boostTimer > 0 ? "#00d4ff" : "#ff2e9a";
  roundRect(ctx, W - 234, H - 62, 190 * clamp(speed / (MAX_SPEED * 1.38), 0, 1), 14, 7); ctx.fill();
  // item slot
  panel(24, H - 168, 150, 132);
  if (heldItem || itemRoulette > 0) {
    const shown = itemRoulette > 0 ? Object.values(ITEMS)[Math.floor(raceTime * 14) % 6] : ITEMS[heldItem];
    text(shown.icon, 99, H - 118, 58, "#fff", "center");
    text(itemRoulette > 0 ? "..." : shown.label, 99, H - 66, 24, "#ffe14d", "center");
  } else {
    text("?", 99, H - 112, 56, "rgba(255,255,255,.4)", "center");
    text("ITEM BOX", 99, H - 66, 20, "#cfc7ff", "center");
  }
  // live standings tower
  panel(24, 156, 196, 8 * 30 + 18);
  standings().forEach((s, i) => {
    const y = 186 + i * 30;
    ctx.fillStyle = s.color; roundRect(ctx, 40, y - 11, 22, 22, 6); ctx.fill();
    text((i + 1) + "  " + s.name, 74, y, 21, s.isPlayer ? "#ffe14d" : "#fff");
    if (s.finished) text("🏁", 196, y, 19, "#fff", "center");
  });
  drawMinimap();
  if (messageTimer > 0) text(message, W / 2, 92, 42, "#ffe14d", "center");
  if (paused) { ctx.fillStyle = "rgba(5,2,20,.6)"; ctx.fillRect(0, 0, W, H); text("⏸ PAUSED — P to resume", W / 2, H / 2, 54, "#fff", "center"); }
}
function drawMinimap() {
  const cx = W - 128, cy = 252, rx = 92, ry = 66;
  panel(cx - rx - 16, cy - ry - 16, (rx + 16) * 2, (ry + 16) * 2, "rgba(10,6,32,.55)");
  ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 9;
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = i / 60 * Math.PI * 2;
    const wob = 1 + Math.sin(a * 3 + trackIndex) * 0.16;
    const px = cx + Math.cos(a) * rx * wob, py = cy + Math.sin(a) * ry * wob;
    i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
  }
  ctx.stroke();
  const dot = (prog, color, big) => {
    const a = (prog % track.trackLength) / track.trackLength * Math.PI * 2 - Math.PI / 2;
    const wob = 1 + Math.sin(a * 3 + trackIndex) * 0.16;
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * rx * wob, cy + Math.sin(a) * ry * wob, big ? 9 : 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#14141c"; ctx.lineWidth = 2; ctx.stroke();
  };
  for (const r of rivals) dot(r.z, r.color, false);
  dot(position, "#ffffff", true);
  text("MAP", cx, cy - ry - 2, 16, "#cfc7ff", "center");
}

function drawTitle() {
  renderRoad();
  // grid of all 8 karts behind the title card
  resetRivals();
  const grid = [RACERS[selectedKart], ...rivals];
  grid.forEach((r, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    drawKart(ctx, 240 + col * 268 + (row ? 90 : 0), 690 - row * 128, row ? 0.82 : 1.02, r,
      { number: (r.index ?? selectedKart) + 1, label: r.name });
  });
  ctx.fillStyle = "rgba(7,3,28,.38)"; ctx.fillRect(0, 0, W, 330);
  text("NEON DRIFT GP", W / 2, 92, 96, "#ffe14d", "center");
  text("★ KART RACER ★", W / 2, 162, 44, "#ff2e9a", "center");
  text(TRACKS[trackIndex].name + "  •  3 LAPS  •  8 RACERS  •  ITEMS + DRIFT BOOST", W / 2, 216, 27, "#fff", "center");
  text("← → choose kart    ↑ ↓ choose track    ENTER / CLICK to race", W / 2, 262, 26, "#00d4ff", "center");
  text("SHIFT drift through turns, release for boost • SPACE use item • grab ? boxes • gold ribbon = shortcut", W / 2, 300, 22, "#cfc7ff", "center");
}
function drawCountdown() {
  renderRoad(); drawPlayerKart();
  const step = Math.ceil(countdown);
  text(step > 0 ? String(step) : "GO!", W / 2, H * 0.36, 190, step > 0 ? "#fff" : "#2ee66b", "center");
  text("ON THE GRID — " + TRACKS[trackIndex].name, W / 2, 84, 36, "#ffe14d", "center");
  text("LAP 1 / " + LAPS_TOTAL, W / 2, 132, 30, "#00d4ff", "center");
}
function drawFinish() {
  renderRoad();
  ctx.fillStyle = "rgba(7,3,28,.55)"; ctx.fillRect(0, 0, W, H);
  text(finalPlace === 1 ? "🏆 YOU WIN!" : "🏁 FINISH — " + ordinal(finalPlace).toUpperCase() + " PLACE", W / 2, 86, 76, finalPlace === 1 ? "#ffe14d" : "#fff", "center");
  text("Time " + fmtTime(finishedAt) + "   •   Best lap " + fmtTime(bestLap) + "   •   " + TRACKS[trackIndex].name, W / 2, 148, 30, "#00d4ff", "center");
  const order = standings();
  // podium top 3
  const podium = [[1, 0.5, 300], [0, 0.5, 0], [2, 0.5, 0]]; // placeholder replaced below
  const spots = [
    { s: order[1], x: W / 2 - 300, h: 120, medal: "🥈" },
    { s: order[0], x: W / 2, h: 190, medal: "🥇" },
    { s: order[2], x: W / 2 + 300, h: 84, medal: "🥉" },
  ];
  for (const spot of spots) {
    if (!spot.s) continue;
    const racer = RACERS.find((r) => r.name === spot.s.name) || RACERS[selectedKart];
    ctx.fillStyle = "#2a2a4a"; ctx.fillRect(spot.x - 110, 560 - spot.h, 220, spot.h + 90);
    ctx.fillStyle = spot.s.color; ctx.fillRect(spot.x - 110, 560 - spot.h, 220, 14);
    drawKart(ctx, spot.x, 548 - spot.h, 1.05, racer, { number: RACERS.indexOf(racer) + 1, label: spot.s.name });
    text(spot.medal, spot.x, 592 - spot.h + 66, 44, "#fff", "center");
  }
  panel(W / 2 - 330, 648, 660, 118);
  order.forEach((s, i) => {
    const x = W / 2 - 300 + (i % 4) * 168, y = 682 + Math.floor(i / 4) * 42;
    ctx.fillStyle = s.color; roundRect(ctx, x, y - 12, 24, 24, 6); ctx.fill();
    text((i + 1) + " " + s.name, x + 32, y, 22, s.isPlayer ? "#ffe14d" : "#fff");
  });
  text("ENTER — next track in the cup", W / 2, 788 - 8, 24, "#cfc7ff", "center");
  for (const c of confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-7, -4, 14, 8); ctx.restore();
  }
}

function frame() {
  ctx.clearRect(0, 0, W, H);
  if (state === "title") drawTitle();
  else if (state === "countdown") drawCountdown();
  else if (state === "finish") drawFinish();
  else { renderRoad(); drawPlayerKart(); drawHUD(); }
  for (const p of particles) { ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); }
}

// staged scenes for screenshots: real game state, driven by the game's own code
function stageShot(name) {
  if (name === "title") { state = "title"; return; }
  startRace(); state = "race";
  if (name === "cover") {
    position = SEG_LEN * 141; playerX = 0.18; speed = MAX_SPEED * 0.92; lap = 2; raceTime = 74.3;
    bestLap = 38.2; heldItem = "rocket"; boostTimer = 1.6;
    rivals.forEach((r, i) => { r.z = position + (i === 0 ? SEG_LEN * 9 : -SEG_LEN * (2 + i * 2.6)); r.offset = [-0.55, 0.5, -0.2, 0.62, -0.7, 0.25, 0.8][i]; r.boost = i === 1 ? 1 : 0; r.lap = 2; });
    say("🚀 ROCKET READY — SPACE!", 9);
  } else if (name === "grid") {
    state = "countdown"; countdown = 2.4;
    rivals.forEach((r, i) => { r.z = SEG_LEN * (4 + i * 2); });
  } else if (name === "item") {
    position = SEG_LEN * 232; playerX = -0.3; speed = MAX_SPEED * 0.8; lap = 3; raceTime = 121.6;
    bestLap = 37.8; heldItem = "star"; drift = 1.8; driftDir = 1;
    rivals.forEach((r, i) => { r.z = position + (i < 2 ? SEG_LEN * (7 + i * 5) : -SEG_LEN * (2 + i * 2.4)); r.offset = [0.4, -0.6, 0.15, 0.7, -0.35, 0.55, -0.8][i]; r.lap = 3; });
    say("🏁 FINAL LAP!", 9);
  } else if (name === "finish") {
    position = SEG_LEN * 30; speed = MAX_SPEED * 0.6; lap = 3; raceTime = 118.4;
    bestLap = 37.8; finishedAt = 118.4; finalPlace = 1; state = "finish";
    rivals.forEach((r, i) => { r.z = position - (i + 1) * SEG_LEN * 9; r.lap = 3; r.finished = 119 + i * 1.7; });
    for (let i = 0; i < 130; i++) confetti.push({ x: Math.random() * W, y: Math.random() * H * 0.7, vy: 150, rot: Math.random() * 6, seed: i, color: ["#ff2e9a","#00d4ff","#ffe14d","#2ee66b","#fff"][i % 5] });
  }
}
if (shot) { stageShot(shot); frame(); }
else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
