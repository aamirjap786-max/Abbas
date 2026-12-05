/* ============================================================
   FX — 2D canvas particles: butterflies, hearts, petals, balloons,
   confetti, smoke, fireworks and touch bursts.
   Two layers: ambient (clean sprites) + fireworks (glowing trails).
   ============================================================ */
(function () {
  const SW = (window.SW = window.SW || {});
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  const PALETTES = {
    pink:   ["#ff5fb0", "#ff8cc8", "#ffb3dc", "#ffffff"],
    purple: ["#9b5cff", "#c39bff", "#7a3cff", "#ffffff"],
    gold:   ["#ffd98a", "#ffe9b8", "#ffc14d", "#ffffff"],
    tgold:  ["#ffe066", "#ffd23f", "#fff2a8", "#ffffff"],
    twhite: ["#ffffff", "#fff6fb", "#ffe4f1", "#ffffff"],
    trose:  ["#ff8fcf", "#ffb0dc", "#ff6fbb", "#ffffff"],
    mix:    ["#ff5fb0", "#9b5cff", "#ffd98a", "#ffb3dc", "#ffffff", "#c39bff"]
  };

  const FX = {
    amb: null, fw: null, a: null, f: null, w: 0, h: 0, dpr: 1,
    running: false, last: 0,
    mobile: /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent),
    // ambient config
    cfg: { hearts: 0, petals: 0, butterflies: 0, balloons: 0 },
    floaters: [], confetti: [], smoke: [], parts: [], rockets: [], tparts: [],
    auto: { on: false, rate: 0.9, t: 0, palette: "mix" },
    glowSpots: []
  };

  /* ---------------- setup ---------------- */
  FX.init = function (ambCanvas) {
    FX.amb = ambCanvas;
    FX.a = ambCanvas.getContext("2d");
    // second canvas for glowing firework trails
    const c = document.createElement("canvas");
    c.id = "fxFw";
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;display:block";
    ambCanvas.parentNode.insertBefore(c, ambCanvas.nextSibling);
    FX.fw = c;
    FX.f = c.getContext("2d");
    FX.resize();
    window.addEventListener("resize", FX.resize);
    FX.running = true;
    requestAnimationFrame(loop);
  };

  FX.resize = function () {
    FX.dpr = FX.mobile ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    FX.w = window.innerWidth;
    FX.h = window.innerHeight;
    [FX.amb, FX.fw].forEach((c) => {
      c.width = FX.w * FX.dpr;
      c.height = FX.h * FX.dpr;
    });
    FX.a.setTransform(FX.dpr, 0, 0, FX.dpr, 0, 0);
    FX.f.setTransform(FX.dpr, 0, 0, FX.dpr, 0, 0);
  };

  /* ---------------- ambient floaters ---------------- */
  // cfg example: {hearts:12, petals:20, butterflies:6, balloons:0}
  FX.setAmbient = function (cfg) {
    const k = FX.mobile ? 0.65 : 1;
    ["hearts", "petals", "butterflies", "balloons"].forEach((t) => {
      FX.cfg[t] = Math.round((cfg[t] || 0) * k);
    });
  };

  function spawnFloater(type, initial) {
    const w = FX.w, h = FX.h;
    const f = { type, x: rand(0, w), y: initial ? rand(0, h) : h + 40, rot: rand(0, TAU), t: rand(0, 100) };
    if (type === "hearts") {
      f.s = rand(8, 20); f.vy = -rand(18, 40); f.sway = rand(10, 28); f.ph = rand(0, TAU);
      f.col = pick(["#ff5fb0", "#ff8cc8", "#ffb3dc", "#ff4d94", "#c39bff"]); f.a = rand(0.55, 0.95);
    } else if (type === "petals") {
      f.s = rand(6, 13); f.y = initial ? rand(0, h) : -20; f.vy = rand(22, 52); f.sway = rand(18, 46);
      f.ph = rand(0, TAU); f.vr = rand(-2, 2); f.col = pick(["#ff7eb6", "#ff9ec9", "#ffc2de", "#f7b6c8"]); f.a = rand(0.6, 0.95);
    } else if (type === "butterflies") {
      f.s = rand(12, 22); f.x = initial ? rand(0, w) : (Math.random() < 0.5 ? -30 : w + 30);
      f.y = rand(h * 0.12, h * 0.8); f.speed = rand(28, 55) * (f.x < w / 2 ? 1 : -1);
      f.ph = rand(0, TAU); f.flap = rand(9, 14); f.wob = rand(20, 50);
      f.c1 = pick(["#ff5fb0", "#c39bff", "#ffd98a", "#ff8cc8"]); f.c2 = pick(["#9b5cff", "#ffb3dc", "#fff1c9"]);
      f.baseY = f.y; f.a = 0.95;
    } else if (type === "balloons") {
      f.s = rand(22, 34); f.x = rand(30, w - 30); f.vy = -rand(38, 80); f.sway = rand(10, 24); f.ph = rand(0, TAU);
      f.col = pick(["#ff5fb0", "#9b5cff", "#ffd98a", "#ff8cc8", "#c39bff"]); f.a = 0.92;
    }
    return f;
  }

  function syncFloaters() {
    ["hearts", "petals", "butterflies", "balloons"].forEach((t) => {
      let n = 0;
      for (const f of FX.floaters) if (f.type === t) n++;
      while (n < FX.cfg[t]) { FX.floaters.push(spawnFloater(t, true)); n++; }
      if (n > FX.cfg[t]) {
        // fade-out extras by marking
        for (const f of FX.floaters) if (f.type === t && n > FX.cfg[t]) { f.dying = true; n--; }
      }
    });
  }

  /* ---------------- drawing helpers ---------------- */
  function heart(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s / 16, s / 16);
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.bezierCurveTo(-18, -6, -10, -18, 0, -8);
    ctx.bezierCurveTo(10, -18, 18, -6, 0, 6);
    ctx.fill(); ctx.restore();
  }
  function petal(ctx, x, y, s, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.55, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  function butterfly(ctx, f) {
    const flap = Math.abs(Math.sin(f.t * f.flap));
    const dir = f.speed > 0 ? 1 : -1;
    ctx.save(); ctx.translate(f.x, f.y); ctx.scale(dir, 1); ctx.rotate(Math.sin(f.t * 2) * 0.15);
    const s = f.s;
    for (let side = -1; side <= 1; side += 2) {
      ctx.save(); ctx.scale(1, side === -1 ? 1 : 1);
      const sx = 0.25 + flap * 0.75;
      // upper wing
      ctx.fillStyle = f.c1; ctx.globalAlpha = 0.92;
      ctx.beginPath(); ctx.ellipse(-s * 0.55 * sx * 0 + 0, side * s * 0.55 * sx, s * 0.95, s * 0.6 * sx, side * 0.5, 0, TAU);
      ctx.save(); ctx.restore(); ctx.fill();
      // lower wing
      ctx.fillStyle = f.c2; ctx.globalAlpha = 0.85;
      ctx.beginPath(); ctx.ellipse(-s * 0.35, side * s * 0.4 * sx, s * 0.6, s * 0.4 * sx, side * -0.4, 0, TAU); ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = "#3b1450";
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.55, s * 0.09, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function balloon(ctx, f) {
    const x = f.x + Math.sin(f.t * 1.1 + f.ph) * f.sway, y = f.y, s = f.s;
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y + s * 1.25);
    ctx.quadraticCurveTo(x + Math.sin(f.t * 2) * 8, y + s * 2.4, x, y + s * 3.4); ctx.stroke();
    const g = ctx.createRadialGradient(x - s * 0.3, y - s * 0.4, s * 0.1, x, y, s * 1.3);
    g.addColorStop(0, "#fff"); g.addColorStop(0.25, f.col); g.addColorStop(1, f.col);
    ctx.fillStyle = g; ctx.globalAlpha = f.a;
    ctx.beginPath(); ctx.ellipse(x, y, s * 0.88, s * 1.15, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y + s * 1.15); ctx.lineTo(x - 4, y + s * 1.4); ctx.lineTo(x + 4, y + s * 1.4); ctx.fill();
    ctx.restore();
  }

  /* ---------------- confetti / smoke ---------------- */
  FX.confettiBurst = function (x, y, n) {
    n = Math.round((n || 140) * (FX.mobile ? 0.6 : 1));
    const cols = PALETTES.mix.concat(["#ffd98a", "#ff5fb0"]);
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05), sp = rand(240, 760);
      FX.confetti.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, w: rand(5, 11), h: rand(3, 6),
        rot: rand(0, TAU), vr: rand(-12, 12), flip: rand(0, TAU), col: pick(cols), life: rand(2.6, 4.2), age: 0,
        shape: Math.random() < 0.25 ? "heart" : "rect"
      });
    }
  };
  FX.confettiRain = function (n) {
    n = Math.round((n || 80) * (FX.mobile ? 0.6 : 1));
    const cols = PALETTES.mix;
    for (let i = 0; i < n; i++) {
      FX.confetti.push({
        x: rand(0, FX.w), y: rand(-FX.h * 0.4, -10), vx: rand(-40, 40), vy: rand(60, 200), w: rand(5, 10), h: rand(3, 6),
        rot: rand(0, TAU), vr: rand(-6, 6), flip: rand(0, TAU), col: pick(cols), life: rand(4, 7), age: 0,
        shape: Math.random() < 0.2 ? "heart" : "rect", rain: true
      });
    }
  };
  FX.smokePuff = function (x, y, n) {
    for (let i = 0; i < (n || 6); i++) {
      FX.smoke.push({
        x: x + rand(-4, 4), y, vx: rand(-10, 10), vy: -rand(40, 90), r: rand(5, 11), grow: rand(14, 30),
        life: rand(1.6, 2.6), age: 0, a: rand(0.28, 0.45)
      });
    }
  };

  /* ---------------- fireworks ---------------- */
  // cb(x,y) replaces the normal burst; look=true draws a little rocket
  FX.rocket = function (tx, ty, palette, cb, look) {
    FX.rockets.push({
      x: tx + (look ? 0 : rand(-30, 30)), y: FX.h + 10, tx, ty, vy: look ? -rand(700, 760) : -rand(520, 760),
      pal: palette || pick(["pink", "purple", "gold", "mix"]), cb: cb, look: !!look, trail: []
    });
  };

  // fireworks that form a word: particles burst from (cx,cy) and settle into the letters
  FX.textBurst = function (text, cx, cy, maxW, o) {
    o = o || {};
    const pal = PALETTES[o.palette] || PALETTES.mix, ref = o.ref || text, tpl = o.font || "900 {s}px 'Cinzel Decorative', serif";
    const m = document.createElement("canvas").getContext("2d"); m.font = tpl.replace("{s}", 100);
    const size = Math.min(o.maxSize || 140, (100 * maxW) / m.measureText(ref).width);
    const c = document.createElement("canvas"), x = c.getContext("2d"); x.font = tpl.replace("{s}", size);
    const w = Math.ceil(x.measureText(text).width) + 16, h = Math.ceil(size * 1.3) + 16; c.width = w; c.height = h;
    x.font = tpl.replace("{s}", size); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.fillText(text, w / 2, h / 2 + size * 0.04);
    const data = x.getImageData(0, 0, w, h).data, step = Math.max(2, Math.round(size / (FX.mobile ? 15 : 12))), r0 = Math.max(1.4, step * 0.58);
    for (let py = 0; py < h; py += step) for (let px = 0; px < w; px += step) {
      if (data[(py * w + px) * 4 + 3] < 120) continue;
      FX.tparts.push({ sx: cx, sy: cy, tx: cx + px - w / 2, ty: cy + py - h / 2, age: -rand(0, 0.12), dur: rand(0.85, 1.35), hold: o.hold || 4,
        col: pick(pal), r: r0 * rand(0.8, 1.2), wob: rand(-40, 40), ph: rand(0, TAU) });
    }
  };

  FX.burst = function (x, y, palette, power) {
    const pal = PALETTES[palette] || PALETTES.mix;
    const k = FX.mobile ? 0.62 : 1;
    const n = Math.round((power || 1) * 80 * k);
    const kind = Math.random();
    for (let i = 0; i < n; i++) {
      let a, sp;
      if (kind < 0.25) { // heart-shaped burst
        const t = (i / n) * TAU;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        FX.parts.push({ x, y, vx: hx * 11 * (power || 1), vy: hy * 11 * (power || 1), g: 120, drag: 0.985,
          life: rand(1.2, 1.9), age: 0, col: pick(pal), r: rand(1.4, 2.6), tw: Math.random() < 0.3 });
        continue;
      }
      a = rand(0, TAU);
      sp = kind < 0.6 ? rand(80, 330) * (power || 1) : (80 + (i % 3) * 90) * (power || 1);
      FX.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 150, drag: 0.982,
        life: rand(1.1, 2.1), age: 0, col: pick(pal), r: rand(1.3, 2.9), tw: Math.random() < 0.35 });
    }
    // white flash core
    FX.parts.push({ x, y, vx: 0, vy: 0, g: 0, drag: 1, life: 0.22, age: 0, col: "#ffffff", r: 26, flash: true });
  };

  // finger/touch magic: small sparkly burst
  FX.sparkle = function (x, y) {
    const pal = PALETTES[pick(["pink", "purple", "gold", "mix"])];
    const n = FX.mobile ? 16 : 26;
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), sp = rand(40, 210);
      FX.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 160, drag: 0.97,
        life: rand(0.6, 1.2), age: 0, col: pick(pal), r: rand(1.2, 2.6), tw: true });
    }
  };

  FX.setAuto = function (on, rate, palette) {
    FX.auto.on = on; if (rate) FX.auto.rate = rate; FX.auto.palette = palette || "mix"; FX.auto.t = 0;
  };

  FX.clearFireworks = function () { FX.parts.length = 0; FX.rockets.length = 0; FX.tparts.length = 0; };

  /* ---------------- main loop ---------------- */
  function loop(now) {
    requestAnimationFrame(loop);
    if (!FX.running) return;
    let dt = (now - FX.last) / 1000; FX.last = now;
    if (!(dt > 0) || dt > 0.1) dt = 0.016;
    syncFloaters();
    updateAmbient(dt);
    updateFireworks(dt);
  }

  function updateAmbient(dt) {
    const ctx = FX.a;
    ctx.clearRect(0, 0, FX.w, FX.h);
    // floaters
    for (let i = FX.floaters.length - 1; i >= 0; i--) {
      const f = FX.floaters[i];
      f.t += dt;
      if (f.dying) { f.a -= dt * 0.8; if (f.a <= 0) { FX.floaters.splice(i, 1); continue; } }
      ctx.globalAlpha = Math.max(0, f.a || 1);
      if (f.type === "hearts") {
        f.y += f.vy * dt; ctx.fillStyle = f.col;
        heart(ctx, f.x + Math.sin(f.t + f.ph) * f.sway, f.y, f.s, Math.sin(f.t * 1.3 + f.ph) * 0.4);
        if (f.y < -40) { Object.assign(f, spawnFloater("hearts", false)); }
      } else if (f.type === "petals") {
        f.y += f.vy * dt; f.rot += f.vr * dt; ctx.fillStyle = f.col;
        petal(ctx, f.x + Math.sin(f.t * 0.9 + f.ph) * f.sway, f.y, f.s, f.rot);
        if (f.y > FX.h + 30) { Object.assign(f, spawnFloater("petals", false)); }
      } else if (f.type === "butterflies") {
        f.x += f.speed * dt; f.y = f.baseY + Math.sin(f.t * 1.6 + f.ph) * f.wob;
        butterfly(ctx, f);
        if (f.x < -60 || f.x > FX.w + 60) { Object.assign(f, spawnFloater("butterflies", false)); }
      } else if (f.type === "balloons") {
        f.y += f.vy * dt; balloon(ctx, f);
        if (f.y < -120) { Object.assign(f, spawnFloater("balloons", false)); f.y = FX.h + 80; }
      }
    }
    ctx.globalAlpha = 1;

    // smoke
    for (let i = FX.smoke.length - 1; i >= 0; i--) {
      const s = FX.smoke[i]; s.age += dt;
      if (s.age > s.life) { FX.smoke.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.grow * dt; s.vy *= 0.99;
      const k = 1 - s.age / s.life;
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
      g.addColorStop(0, "rgba(255,225,240," + (s.a * k) + ")");
      g.addColorStop(1, "rgba(255,225,240,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
    }

    // confetti
    for (let i = FX.confetti.length - 1; i >= 0; i--) {
      const c = FX.confetti[i]; c.age += dt;
      if (c.age > c.life || c.y > FX.h + 30) { FX.confetti.splice(i, 1); continue; }
      c.vy += (c.rain ? 30 : 520) * dt; c.vx *= c.rain ? 1 : 0.985; if (!c.rain) c.vy *= 0.99;
      c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.flip += 7 * dt;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, (c.life - c.age) * 1.5);
      ctx.fillStyle = c.col;
      if (c.shape === "heart") heart(ctx, 0, 0, c.w * 1.1, 0);
      else { ctx.scale(1, Math.cos(c.flip)); ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function updateFireworks(dt) {
    const ctx = FX.f;
    const active = FX.parts.length || FX.rockets.length || FX.tparts.length || FX.auto.on;
    if (active) FX._idle = 0; else if ((FX._idle = (FX._idle || 0) + 1) > 60) return;

    // fade previous frame -> glowing trails
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    ctx.fillRect(0, 0, FX.w, FX.h);
    ctx.globalCompositeOperation = "lighter";

    // auto launcher
    if (FX.auto.on) {
      FX.auto.t -= dt;
      if (FX.auto.t <= 0) {
        FX.auto.t = rand(0.35, 0.9) / FX.auto.rate;
        FX.rocket(rand(FX.w * 0.12, FX.w * 0.88), rand(FX.h * 0.12, FX.h * 0.5),
          FX.auto.palette === "mix" ? undefined : FX.auto.palette);
      }
    }

    // rockets
    for (let i = FX.rockets.length - 1; i >= 0; i--) {
      const r = FX.rockets[i];
      r.vy *= Math.pow(0.992, dt * 60); r.y += r.vy * dt;
      r.x += (r.tx - r.x) * Math.min(1, dt * 2.5);
      if (r.look) {
        ctx.save(); ctx.translate(r.x, r.y);
        const fl = 14 + Math.random() * 8, g = ctx.createLinearGradient(0, 6, 0, 6 + fl); g.addColorStop(0, "rgba(255,230,160,.95)"); g.addColorStop(1, "rgba(255,95,176,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(3, 6); ctx.lineTo(0, 6 + fl); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(5.5, -3, 4, 7); ctx.lineTo(-4, 7); ctx.quadraticCurveTo(-5.5, -3, 0, -12); ctx.fill();
        ctx.fillStyle = "#ff5fb0"; ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(3.6, -5); ctx.lineTo(-3.6, -5); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-8, 10); ctx.lineTo(-4, 7); ctx.fill(); ctx.beginPath(); ctx.moveTo(4, 2); ctx.lineTo(8, 10); ctx.lineTo(4, 7); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = "#ffe9b8"; ctx.shadowColor = "#ffd98a"; ctx.shadowBlur = FX.mobile ? 0 : 12;
        ctx.beginPath(); ctx.arc(r.x, r.y, 2.2, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      }
      if (Math.random() < 0.7) FX.parts.push({ x: r.x, y: r.y, vx: rand(-14, 14), vy: rand(10, 40), g: 60, drag: 0.95,
        life: rand(0.25, 0.55), age: 0, col: "#ffd98a", r: 1.2 });
      if (r.y <= r.ty || r.vy > (r.look ? -25 : -90)) { if (r.cb) r.cb(r.x, r.y); else FX.burst(r.x, r.y, r.pal, rand(0.85, 1.3)); FX.rockets.splice(i, 1); }
    }

    // word particles
    for (let i = FX.tparts.length - 1; i >= 0; i--) {
      const p = FX.tparts[i]; p.age += dt; if (p.age < 0) continue;
      let a = 1, x, y;
      if (p.age < p.dur) {
        const k = p.age / p.dur, e = 1 - Math.pow(1 - k, 3), w = Math.sin(k * Math.PI) * (1 - k);
        x = p.sx + (p.tx - p.sx) * e + w * p.wob; y = p.sy + (p.ty - p.sy) * e - w * p.wob * 0.5; a = Math.min(1, k * 3);
      } else {
        const t = p.age - p.dur; x = p.tx + Math.sin(t * 3 + p.ph) * 0.6; y = p.ty + Math.cos(t * 2.6 + p.ph) * 0.6; a = 0.78 + 0.22 * Math.sin(t * 9 + p.ph);
        if (t > p.hold) { const f = (t - p.hold) / 1.2; if (f >= 1) { FX.tparts.splice(i, 1); continue; } a *= 1 - f; y += f * f * 40; }
      }
      ctx.globalAlpha = a; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill();
    }
    // particles
    for (let i = FX.parts.length - 1; i >= 0; i--) {
      const p = FX.parts[i]; p.age += dt;
      if (p.age > p.life) { FX.parts.splice(i, 1); continue; }
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - p.age / p.life;
      let alpha = k;
      if (p.tw) alpha *= 0.55 + 0.45 * Math.sin(p.age * 38 + i);
      ctx.globalAlpha = Math.max(0, alpha);
      if (p.flash) {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (1 + p.age * 8));
        g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.age * 8), 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = p.col; ctx.shadowColor = p.col; ctx.shadowBlur = FX.mobile ? 0 : 8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + k * 0.6), 0, TAU); ctx.fill();
      }
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  SW.FX = FX;
  SW.PALETTES = PALETTES;
})();
