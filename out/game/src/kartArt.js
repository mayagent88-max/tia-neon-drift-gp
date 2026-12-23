// Procedural kart + scenery drawing: every racer distinct by colour, readable at thumbnail size.
export function drawKart(ctx, x, y, scale, racer, opts = {}) {
  const w = 190 * scale, h = 120 * scale;
  ctx.save(); ctx.translate(x, y);
  if (opts.spin) ctx.rotate(opts.spin);
  if (opts.lean) ctx.rotate(opts.lean);
  // shadow
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(0, 4 * scale, w * 0.52, h * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  // boost flames
  if (opts.boost) {
    for (const fx of [-w * 0.22, w * 0.22]) {
      const fl = (46 + Math.random() * 40) * scale;
      const g = ctx.createLinearGradient(0, 0, 0, fl);
      g.addColorStop(0, "#fff"); g.addColorStop(0.35, "#00d4ff"); g.addColorStop(1, "rgba(255,46,154,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(fx - 13 * scale, 0); ctx.lineTo(fx + 13 * scale, 0); ctx.lineTo(fx, fl); ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels
  ctx.fillStyle = "#14141c";
  for (const wx of [-w * 0.46, w * 0.46]) {
    roundRect(ctx, wx - w * 0.11, -h * 0.42, w * 0.22, h * 0.46, 10 * scale); ctx.fill();
    ctx.fillStyle = racer.accent; ctx.beginPath(); ctx.arc(wx, -h * 0.19, w * 0.055, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#14141c";
  }
  // body
  const body = ctx.createLinearGradient(0, -h, 0, 0);
  body.addColorStop(0, racer.color); body.addColorStop(1, shade(racer.color, -45));
  ctx.fillStyle = body;
  roundRect(ctx, -w * 0.42, -h * 0.62, w * 0.84, h * 0.58, 22 * scale); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = Math.max(1, 3 * scale); ctx.stroke();
  // spoiler
  ctx.fillStyle = shade(racer.color, -25);
  roundRect(ctx, -w * 0.5, -h * 0.98, w, h * 0.16, 8 * scale); ctx.fill();
  ctx.fillStyle = racer.accent; ctx.fillRect(-w * 0.5, -h * 0.86, w, h * 0.05);
  ctx.fillStyle = "#22222e";
  ctx.fillRect(-w * 0.3, -h * 0.84, w * 0.08, h * 0.26); ctx.fillRect(w * 0.22, -h * 0.84, w * 0.08, h * 0.26);
  // driver helmet
  ctx.fillStyle = racer.accent;
  ctx.beginPath(); ctx.arc(0, -h * 0.72, w * 0.17, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#101018"; roundRect(ctx, -w * 0.15, -h * 0.78, w * 0.3, h * 0.1, 6 * scale); ctx.fill();
  ctx.fillStyle = racer.color; ctx.fillRect(-w * 0.035, -h * 0.9, w * 0.07, h * 0.2);
  // exhausts + number plate
  ctx.fillStyle = "#cfd6e4";
  for (const ex of [-w * 0.22, w * 0.22]) { ctx.beginPath(); ctx.arc(ex, -h * 0.1, w * 0.045, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#fff"; roundRect(ctx, -w * 0.13, -h * 0.46, w * 0.26, h * 0.24, 6 * scale); ctx.fill();
  ctx.fillStyle = "#14141c"; ctx.font = `900 ${Math.max(8, 30 * scale)}px Arial`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(opts.number || ""), 0, -h * 0.33);
  if (opts.shield) {
    ctx.strokeStyle = "rgba(0,212,255,.9)"; ctx.lineWidth = Math.max(2, 5 * scale);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w * 0.62, h * 0.66, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (opts.star) {
    ctx.fillStyle = "rgba(255,225,77,.35)";
    ctx.beginPath(); ctx.ellipse(0, -h * 0.5, w * 0.64, h * 0.7, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  if (opts.label) {
    ctx.save();
    ctx.font = `900 ${Math.max(11, 26 * scale)}px Arial`; ctx.textAlign = "center";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(0,0,0,.65)";
    ctx.strokeText(opts.label, x, y - h * 1.18);
    ctx.fillStyle = "#fff"; ctx.fillText(opts.label, x, y - h * 1.18);
    ctx.restore();
  }
}
export function drawScenery(ctx, kind, x, y, scale, track) {
  const s = scale;
  ctx.save(); ctx.translate(x, y);
  if (kind === "palm") {
    ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = Math.max(2, 14 * s);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(30 * s, -160 * s, 70 * s, -300 * s); ctx.stroke();
    ctx.strokeStyle = "#1fae5f"; ctx.lineWidth = Math.max(2, 11 * s);
    for (let i = 0; i < 7; i++) {
      const a = -0.2 - i * 0.42;
      ctx.beginPath(); ctx.moveTo(70 * s, -300 * s);
      ctx.quadraticCurveTo(70 * s + Math.cos(a) * 150 * s, -300 * s + Math.sin(a) * 90 * s - 40 * s,
        70 * s + Math.cos(a) * 230 * s, -300 * s + Math.sin(a) * 130 * s + 70 * s); ctx.stroke();
    }
  } else if (kind === "pine") {
    ctx.fillStyle = "#5a3a1e"; ctx.fillRect(-9 * s, -70 * s, 18 * s, 70 * s);
    ctx.fillStyle = "#14663f";
    for (let i = 0; i < 3; i++) {
      const w = (190 - i * 45) * s, yy = -(60 + i * 95) * s;
      ctx.beginPath(); ctx.moveTo(-w / 2, yy); ctx.lineTo(w / 2, yy); ctx.lineTo(0, yy - 150 * s); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(-26 * s, -352 * s); ctx.lineTo(26 * s, -352 * s); ctx.lineTo(0, -402 * s); ctx.closePath(); ctx.fill();
  } else if (kind === "cactus") {
    ctx.fillStyle = "#1e8a4c";
    roundRect(ctx, -22 * s, -300 * s, 44 * s, 300 * s, 22 * s); ctx.fill();
    roundRect(ctx, -95 * s, -220 * s, 34 * s, 110 * s, 17 * s); ctx.fill();
    roundRect(ctx, 62 * s, -260 * s, 34 * s, 130 * s, 17 * s); ctx.fill();
    ctx.fillStyle = "#ff2e9a"; ctx.beginPath(); ctx.arc(0, -312 * s, 18 * s, 0, Math.PI * 2); ctx.fill();
  } else if (kind === "rock") {
    ctx.fillStyle = "#8a5a3a";
    ctx.beginPath(); ctx.moveTo(-130 * s, 0); ctx.lineTo(-70 * s, -190 * s); ctx.lineTo(30 * s, -250 * s);
    ctx.lineTo(130 * s, -90 * s); ctx.lineTo(150 * s, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.18)";
    ctx.beginPath(); ctx.moveTo(-70 * s, -190 * s); ctx.lineTo(30 * s, -250 * s); ctx.lineTo(60 * s, -120 * s); ctx.lineTo(-30 * s, -90 * s); ctx.closePath(); ctx.fill();
  } else if (kind === "sign") {
    ctx.fillStyle = "#333"; ctx.fillRect(-7 * s, -190 * s, 14 * s, 190 * s);
    ctx.fillStyle = track.rumble[1]; roundRect(ctx, -120 * s, -320 * s, 240 * s, 135 * s, 16 * s); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(2, 7 * s); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = `900 ${52 * s}px Arial`; ctx.textAlign = "center";
    ctx.fillText("DRIFT!", 0, -245 * s);
    ctx.font = `900 ${34 * s}px Arial`; ctx.fillText("★ GP ★", 0, -205 * s);
  } else if (kind === "stand") {
    ctx.fillStyle = "#2a2a3e"; ctx.fillRect(-230 * s, -240 * s, 460 * s, 240 * s);
    const cols = ["#ff2e9a", "#00d4ff", "#ffe14d", "#2ee66b", "#fff", "#ff9f1a"];
    for (let r = 0; r < 6; r++) for (let c = 0; c < 22; c++) {
      ctx.fillStyle = cols[(r * 7 + c * 3) % cols.length];
      ctx.beginPath(); ctx.arc((-205 + c * 19) * s, (-205 + r * 32) * s, 7.5 * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = track.rumble[1]; ctx.fillRect(-245 * s, -278 * s, 490 * s, 34 * s);
  } else if (kind === "arch" || kind === "gantry") {
    const w = 2350 * s, h = 620 * s;
    ctx.fillStyle = "#1b1b2c";
    ctx.fillRect(-w / 2, -h, 60 * s, h); ctx.fillRect(w / 2 - 60 * s, -h, 60 * s, h);
    ctx.fillStyle = kind === "gantry" ? "#14141c" : track.rumble[1];
    roundRect(ctx, -w / 2, -h - 130 * s, w, 140 * s, 24 * s); ctx.fill();
    if (kind === "gantry") {
      for (let i = 0; i < 24; i++) { ctx.fillStyle = i % 2 ? "#fff" : "#14141c"; ctx.fillRect(-w / 2 + i * w / 24, -h - 130 * s, w / 24, 34 * s); }
      ctx.fillStyle = "#ffe14d"; ctx.font = `900 ${86 * s}px Arial`; ctx.textAlign = "center";
      ctx.fillText("NEON DRIFT GP", 0, -h - 18 * s);
    } else {
      ctx.fillStyle = "#fff"; ctx.font = `900 ${76 * s}px Arial`; ctx.textAlign = "center";
      ctx.fillText("★ BOOST ZONE ★", 0, -h - 32 * s);
    }
  }
  ctx.restore();
}
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}
