/* ============================================================
   EXTRA PAGES 16-20 (self-contained; pages 1-15 are untouched)
   16 journey · 17 sky · 18 gift · 19 party · 20 eternal
   Each page builds its 3D group when entered and DISPOSES it
   (geometries, materials, textures, updaters, tweens) on leave.
   ============================================================ */
(function () {
  const SW = (window.SW = window.SW || {});
  const X = SW.CONFIG_EXTRA || {};
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const NAMES = ["journey", "sky", "gift", "party", "eternal"];
  let A = null, S, FX, AU, gs, $;
  const live = {};
  const E = (SW.Extra = { names: NAMES });

  /* ---------------- DOM for the five stages ---------------- */
  const HTML = {
    journey: `
      <div class="panel-top"><h2 class="title" id="jTitle"></h2><p class="hint" id="jSub"></p></div>
      <div class="mcard" id="jCard"><div class="mc-n" id="jN"></div><div class="mc-cap" id="jCap"></div><div class="mc-note" id="jNote"></div></div>
      <div class="panel-bottom"><button class="chip" id="jSkip">Next memory ›</button><button class="btn glow hidden" id="jNext" data-next></button></div>`,
    sky: `
      <div class="panel-top"><h2 class="title" id="sTitle"></h2><p class="hint" id="sHint"></p></div>
      <div class="wish-glow" id="wishGlow"></div>
      <div class="panel-bottom"><button class="chip" id="sSkip">Skip ›</button><button class="btn glow hidden" id="sNext" data-next></button></div>`,
    gift: `
      <div class="panel-top"><h2 class="title" id="gTitle"></h2><p class="hint" id="gHint"></p></div>
      <div class="g-msg" id="gMsg"></div>
      <div class="panel-bottom"><button class="btn glow" id="gOpen"></button><button class="btn glow hidden" id="gNext" data-next></button></div>`,
    party: `
      <div class="panel-top"><h2 class="title" id="pTitle"></h2><p class="hint" id="pSub"></p></div>
      <div class="panel-bottom"><button class="btn glow hidden" id="pNext" data-next></button></div>`,
    eternal: `
      <div class="et-top"><div class="script et-sub" id="etSub"></div><h1 class="et-name" id="etName"></h1></div>
      <div class="et-bottom"><p class="script et-msg" id="etMsg"></p><button class="chip hidden" id="etReplay"></button></div>`
  };

  /* ---------------- helpers ---------------- */
  // Everything a page adds (updaters, tap targets, tweens, timers, 3D group) is recorded so leave() can remove it.
  function newPage(name, pos) {
    const g = new THREE.Group(); g.position.set(pos[0], pos[1], pos[2]); g.visible = false; S.scene.add(g); S.groups[name] = g;
    const r = { name, group: g, u0: S.updaters.length, t0: S.tapTargets.length, u1: 0, t1: 0, tweens: [], timers: [], tok: 0 };
    live[name] = r; return r;
  }
  function seal(r) { r.u1 = S.updaters.length; r.t1 = S.tapTargets.length; }
  const later = (r, sec, fn) => { const t = gs.delayedCall(sec, () => { if (live[r.name] === r) fn(); }); r.tweens.push(t); return t; };
  const tween = (r, t) => { r.tweens.push(t); return t; };

  function disposeGroup(g) {
    const shared = new Set(S.photoTex || []);
    g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      ms.forEach((m) => { if (m.map && !shared.has(m.map)) m.map.dispose(); m.dispose(); });
    });
    while (g.children.length) g.remove(g.children[0]);
  }
  function endPage(name) {
    const r = live[name]; if (!r) return; r.tok++;
    r.tweens.forEach((t) => { try { t.kill(); } catch (e) {} }); r.timers.forEach((t) => { clearInterval(t); clearTimeout(t); });
    S.updaters.splice(r.u0, Math.max(0, r.u1 - r.u0)); S.tapTargets.splice(r.t0, Math.max(0, r.t1 - r.t0));
    gs.killTweensOf(S.camPos); gs.killTweensOf(S.camTarget);
    S.scene.remove(r.group); disposeGroup(r.group); delete S.groups[name]; delete live[name]; delete S.poses[name];
  }

  // camera: fly to the page's pose (optionally starting from an offset), then optional gentle drift
  function go(r, dur, from, drift) {
    const name = r.name, p = S.poses[name](); S.stage = name; S.setVisible([name]);
    if (from) { S.camPos.set(p.pos.x + from.x, p.pos.y + from.y, p.pos.z + from.z); S.camTarget.copy(p.look); }
    gs.killTweensOf(S.camPos); gs.killTweensOf(S.camTarget);
    tween(r, gs.to(S.camTarget, { x: p.look.x, y: p.look.y, z: p.look.z, duration: dur, ease: "power3.inOut" }));
    tween(r, gs.to(S.camPos, { x: p.pos.x, y: p.pos.y, z: p.pos.z, duration: dur, ease: "power3.inOut", onComplete: () => { r.drift = drift || null; } }));
  }
  function addDrift(r) {
    S.addUpdater((dt, t) => {
      if (!r.drift || !r.group.visible) return; const p = S.poses[r.name]; if (!p) return; const b = p(), d = r.drift;
      S.camPos.x = b.pos.x + Math.sin(t * 0.15) * d.x; S.camPos.y = b.pos.y + Math.sin(t * 0.11) * d.y;
      S.camTarget.x = b.look.x + Math.sin(t * 0.12 + 1) * d.x * 0.4; S.camTarget.y = b.look.y + Math.sin(t * 0.09) * d.y * 0.3;
    });
  }
  function pts(n, fn, scale, sizeMin, sizeMax, colA, colB) {
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const p = fn(i); pos.set([p[0], p[1], p[2]], i * 3); const c = Math.random() < 0.5 ? colA : colB; col.set(c, i * 3);
      sz[i] = rand(sizeMin, sizeMax); ph[i] = rand(0, 60);
    }
    return S.makePoints(pos, col, sz, ph, scale);
  }
  const GOLD = [1, 0.82, 0.45], PINK = [1, 0.6, 0.85], WHITE = [1, 0.95, 0.9], LILAC = [0.78, 0.65, 1];
  const mobile = () => S.mobile;
  const clearTxt = (id) => { const e = $(id); if (e) e.textContent = ""; };

  /* ====================================================================
     PAGE 16 — A JOURNEY OF MEMORIES
     ==================================================================== */
  function enterJourney() {
    const C = X.journey || {}, r = newPage("journey", [-100, 0, 0]), g = r.group, photos = SW.CONFIG.photos;
    const N = Math.min(12, photos.length), frames = [], path = [];
    for (let i = 0; i < N; i++) {
      const idx = Math.floor((i * photos.length) / N), f = S.makeFrame(idx, 1.5);
      const x = Math.sin(i * 0.95) * 2.2, y = Math.sin(i * 0.7 + 1) * 0.6, z = -i * 3.8;
      f.position.set(x, y, z); f.rotation.y = -Math.sin(i * 0.95) * 0.25; f.userData.ph = rand(0, TAU); f.userData.by = y; f.userData.idx = idx;
      const halo = S.glowSprite("255,200,110", 4.2, 0.22); halo.position.set(0, 0, -0.4); f.add(halo);
      g.add(f); frames.push(f); path.push(new THREE.Vector3(x, y, z));
    }
    const dust = pts(mobile() ? 90 : 150, () => [rand(-6, 6), rand(-3.5, 3.5), rand(-N * 3.8, 4)], 0.04, 2, 5, GOLD, WHITE); g.add(dust);
    [["255,170,200", 30, -2, 3, -22, 0.2], ["255,200,120", 36, 4, -3, -40, 0.18], ["150,110,255", 40, -4, 2, -30, 0.2]].forEach((d) => {
      const s = S.glowSprite(d[0], d[1], d[5]); s.position.set(d[2], d[3], d[4]); g.add(s);
    });
    S.addUpdater((dt, t) => {
      if (!g.visible) return; dust.rotation.y += dt * 0.02;
      frames.forEach((f) => { f.position.y = f.userData.by + Math.sin(t * 0.9 + f.userData.ph) * 0.08; });
    });
    addDrift(r); seal(r);

    const dist = S.fit(2.0, 2.7, 4.6);
    const poseAt = (i) => S.frame(g.position.x + path[i].x, g.position.z + path[i].z, g.position.y + path[i].y, dist, 0.42);
    r.idx = 0; S.poses.journey = () => poseAt(r.idx); S.parallax = 0.3;
    FX.setAmbient({ hearts: 4, petals: 4 }); FX.setAuto(false);

    $("jTitle").textContent = C.title || ""; $("jSub").textContent = C.subtitle || "";
    $("jNext").textContent = C.cta || "Next"; $("jNext").classList.add("hidden"); $("jSkip").classList.remove("hidden"); $("jSkip").onclick = () => advance(true);

    const note = (i) => {
      const card = $("jCard"); $("jN").textContent = "Memory " + (i + 1) + " of " + N; $("jCap").textContent = photos[frames[i].userData.idx].caption;
      $("jNote").textContent = (C.notes || [])[i] || "";
      gs.killTweensOf(card); tween(r, gs.fromTo(card, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1, delay: i ? 1.1 : 1.6, ease: "power2.out" }));
    };
    const hold = () => later(r, 5.6, () => advance(false));
    let timer = null;
    function advance(manual) {
      if (timer) { timer.kill(); timer = null; }
      if (r.idx >= N - 1) { finish(); return; }
      r.idx++; const p = poseAt(r.idx); r.drift = null;
      gs.killTweensOf(S.camPos); gs.killTweensOf(S.camTarget);
      tween(r, gs.to(S.camTarget, { x: p.look.x, y: p.look.y, z: p.look.z, duration: 2.4, ease: "power2.inOut" }));
      tween(r, gs.to(S.camPos, { x: p.pos.x, y: p.pos.y, z: p.pos.z, duration: 2.4, ease: "power2.inOut" }));
      gs.to($("jCard"), { opacity: 0, y: 10, duration: 0.35 }); note(r.idx); timer = hold();
    }
    function finish() {
      $("jSub").textContent = C.done || ""; $("jSkip").classList.add("hidden"); A.revealBtn($("jNext")); FX.sparkle(innerWidth / 2, innerHeight * 0.4);
    }
    go(r, 3, { x: 0, y: 0.6, z: 6 }, { x: 0.25, y: 0.12 }); note(0); timer = hold();
  }

  /* ====================================================================
     PAGE 17 — A SKY FULL OF WISHES
     ==================================================================== */
  function cloudTex() {
    const c = document.createElement("canvas"); c.width = 256; c.height = 128; const x = c.getContext("2d");
    for (let i = 0; i < 14; i++) {
      const px = rand(40, 216), py = rand(40, 88), rr = rand(24, 52), gr = x.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, "rgba(210,180,255,.55)"); gr.addColorStop(1, "rgba(210,180,255,0)"); x.fillStyle = gr; x.beginPath(); x.arc(px, py, rr, 0, TAU); x.fill();
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function trailTex() {
    const c = document.createElement("canvas"); c.width = 256; c.height = 8; const x = c.getContext("2d"), gr = x.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, "rgba(255,230,160,0)"); gr.addColorStop(0.8, "rgba(255,225,150,.9)"); gr.addColorStop(1, "rgba(255,255,255,1)");
    x.fillStyle = gr; x.fillRect(0, 0, 256, 8); const t = new THREE.CanvasTexture(c); return t;
  }
  function enterSky() {
    const C = X.sky || {}, r = newPage("sky", [0, 0, -100]), g = r.group;
    const stars = pts(mobile() ? 380 : 650, () => {
      const v = new THREE.Vector3(rand(-1, 1), rand(-0.6, 1), rand(-1, 0.3)).normalize().multiplyScalar(rand(22, 60)); return [v.x, v.y + 2, v.z - 8];
    }, 0.08, 2.5, 7, WHITE, LILAC); g.add(stars);
    const dust = pts(mobile() ? 70 : 120, () => [rand(-12, 12), rand(-6, 8), rand(-18, 4)], 0.035, 2, 5, GOLD, GOLD); g.add(dust);
    const ct = cloudTex(), clouds = [];
    for (let i = 0; i < (mobile() ? 5 : 7); i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ct, transparent: true, opacity: 0.26, depthWrite: false, color: pick([0xffb3dc, 0xc39bff, 0xffd9a0]) }));
      s.scale.set(rand(14, 22), rand(5, 8), 1); s.position.set(rand(-16, 16), rand(-7, 7), -rand(14, 30)); s.userData.v = rand(0.15, 0.4); g.add(s); clouds.push(s);
    }
    const tt = trailTex(), trails = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(7, 0.07), new THREE.MeshBasicMaterial({ map: tt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: 0 }));
      m.rotation.z = Math.PI + 0.45; m.visible = false; m.userData = { t: 0, life: 0, wait: rand(0.5, 3) }; g.add(m); trails.push(m);
    }
    S.addUpdater((dt, t) => {
      if (!g.visible) return; stars.rotation.y += dt * 0.006; dust.rotation.y -= dt * 0.03; dust.position.y = Math.sin(t * 0.3) * 0.4;
      clouds.forEach((c) => { c.position.x += c.userData.v * dt; if (c.position.x > 20) c.position.x = -20; });
      trails.forEach((m) => {
        const u = m.userData;
        if (u.life <= 0) { u.wait -= dt; if (u.wait <= 0) { u.life = 1.2; u.t = 0; m.position.set(rand(-4, 12), rand(3, 9), -rand(8, 20)); m.visible = true; } return; }
        u.t += dt / u.life; if (u.t >= 1) { u.life = 0; u.wait = rand(1, 3.5); m.visible = false; return; }
        m.position.x -= Math.cos(0.45) * 12 * dt; m.position.y -= Math.sin(0.45) * 12 * dt; m.material.opacity = Math.sin(u.t * Math.PI) * 0.9;
      });
    });
    addDrift(r); seal(r);

    const d = 14; S.poses.sky = () => S.frame(g.position.x, g.position.z, g.position.y + 1, d, 0.5); S.parallax = 0.8;
    FX.setAmbient({}); FX.setAuto(false);
    $("sTitle").textContent = C.title || ""; $("sHint").textContent = C.hint || ""; $("sNext").textContent = C.cta || "Next";
    $("sNext").classList.add("hidden"); $("sSkip").classList.remove("hidden"); $("wishGlow").style.opacity = 0;

    const wishes = C.wishes || [], el = $("wishGlow"); let i = 0, timer = null;
    const showWish = () => {
      if (live.sky !== r) return;
      if (i >= wishes.length) { finish(); return; }
      el.textContent = wishes[i++]; gs.killTweensOf(el);
      tween(r, gs.fromTo(el, { opacity: 0, y: 18, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 1.2, ease: "power2.out" }));
      tween(r, gs.to(el, { opacity: 0, y: -14, duration: 0.9, delay: 3.1 }));
      const s = S.glowSprite("255,225,150", 1.8, 0); s.position.set(rand(-5, 5), rand(1, 5), -rand(4, 10)); g.add(s);
      tween(r, gs.to(s.material, { opacity: 1, duration: 0.8, yoyo: true, repeat: 1, onComplete: () => { g.remove(s); s.material.map.dispose(); s.material.dispose(); } }));
      tween(r, gs.to(s.scale, { x: 4.5, y: 4.5, duration: 1.6 }));
      FX.sparkle(innerWidth * (0.3 + Math.random() * 0.4), innerHeight * (0.35 + Math.random() * 0.2)); if (AU.chime) AU.chime(3);
      timer = later(r, 5.0, showWish);
    };
    function finish() { $("sSkip").classList.add("hidden"); $("sHint").textContent = "Every one of them is for you ♥"; A.revealBtn($("sNext")); }
    $("sSkip").onclick = () => { if (timer) timer.kill(); gs.killTweensOf(el); gs.to(el, { opacity: 0, duration: 0.3 }); finish(); };
    go(r, 3, { x: 0, y: 2, z: 5 }, { x: 1.6, y: 0.7 }); timer = later(r, 1.6, showWish);
  }

  /* ====================================================================
     PAGE 18 — THE SPECIAL SURPRISE (gift reveal)
     ==================================================================== */
  function radialTex(rgba) {
    const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, rgba); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
  }
  function enterGift() {
    const C = X.gift || {}, r = newPage("gift", [0, -110, 0]), g = r.group, root = new THREE.Group(); g.add(root);
    const gold = () => new THREE.MeshStandardMaterial({ color: 0xffc94d, metalness: 0.5, roughness: 0.32, emissive: 0x7a5010, emissiveIntensity: 0.4 });
    const boxM = new THREE.MeshStandardMaterial({ color: 0xff7ab8, roughness: 0.38, metalness: 0.1, emissive: 0x8a2a5a, emissiveIntensity: 0.25 });
    const lidM = new THREE.MeshStandardMaterial({ color: 0xff5fa6, roughness: 0.34, metalness: 0.12, emissive: 0x8a1f50, emissiveIntensity: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.5, 2.2), boxM); root.add(body);
    [[0.4, 1.51, 2.22], [2.22, 1.51, 0.4]].forEach((s) => root.add(new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), gold())));
    // lid (pivot on its back edge so it can tilt open)
    const lid = new THREE.Group(); lid.position.set(0, 0.75, 0); root.add(lid);
    const lm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 2.4), lidM); lm.position.y = 0.225; lid.add(lm);
    [[0.4, 0.46, 2.42], [2.42, 0.46, 0.4]].forEach((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), gold()); m.position.y = 0.225; lid.add(m); });
    // bow
    const bow = new THREE.Group(); bow.position.set(0, 0.5, 0); lid.add(bow);
    [-1, 1].forEach((s) => {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 10, 24), gold()); loop.scale.set(1, 1.25, 0.6); loop.position.set(s * 0.36, 0.3, 0); loop.rotation.z = s * -0.9; bow.add(loop);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.7, 0.05), gold()); tail.position.set(s * 0.28, -0.02, 0.1); tail.rotation.z = s * 0.45; bow.add(tail);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), gold()); knot.position.y = 0.3; bow.add(knot);
    // inside: glow disc, light beam, rising heart
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.77; root.add(disc);
    const beam = S.glowSprite("255,225,150", 1, 0); beam.scale.set(2.4, 10, 1); beam.position.y = 5; root.add(beam);
    const inner = S.glowSprite("255,200,120", 5, 0); inner.position.y = 0.9; root.add(inner);
    const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(S.heartShape(), { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({ color: 0xff3f98, emissive: 0xff3f98, emissiveIntensity: 0.6, roughness: 0.3 }));
    heart.geometry.center(); heart.scale.setScalar(0.01); heart.position.y = 0.9; root.add(heart);
    // soft shadow + orbiting golden sparks
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: radialTex("rgba(0,0,0,.55)"), transparent: true, depthWrite: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = -2.1; g.add(sh);
    const sparks = pts(mobile() ? 60 : 100, () => { const a = rand(0, TAU), rr = rand(2, 4); return [Math.cos(a) * rr, rand(-1.5, 2.5), Math.sin(a) * rr]; }, 0.035, 2, 5, GOLD, PINK); g.add(sparks);
    const halo = S.glowSprite("255,150,200", 9, 0.25); halo.position.z = -2; g.add(halo);
    const st = { opened: false, speed: 0.45 };
    root.userData.onTap = () => open(); S.tapTargets.push(root);
    S.addUpdater((dt, t) => {
      if (!g.visible) return;
      root.position.y = Math.sin(t * 1.1) * 0.14; root.rotation.y += dt * st.speed; sparks.rotation.y += dt * (st.opened ? 0.9 : 0.35);
      heart.rotation.y += dt * 1.6; halo.material.opacity = 0.2 + Math.sin(t * 1.3) * 0.05;
    });
    seal(r);

    const dist = S.fit(4.4, 5.4, 7.6);
    S.poses.gift = () => S.frame(g.position.x, g.position.z, g.position.y + 0.6, dist, 0.46); S.parallax = 0.35;
    FX.setAmbient({ hearts: 4, petals: 3 }); FX.setAuto(false);
    $("gTitle").textContent = C.title || ""; $("gHint").textContent = C.hint || ""; $("gOpen").textContent = C.openBtn || "Open"; $("gNext").textContent = C.cta || "Next";
    $("gOpen").classList.remove("hidden"); $("gNext").classList.add("hidden"); $("gMsg").textContent = ""; $("gOpen").onclick = () => open();

    function open() {
      if (st.opened || live.gift !== r) return; st.opened = true; $("gOpen").classList.add("hidden"); $("gHint").textContent = "";
      if (AU.chime) AU.chime(4);
      const tl = gs.timeline(); r.tweens.push(tl);
      tl.to(root.rotation, { z: 0.06, duration: 0.07, yoyo: true, repeat: 7, ease: "none" }, 0)
        .to(st, { speed: 1.6, duration: 0.8 }, 0)
        .to(root.rotation, { z: 0, duration: 0.1 }, 0.62)
        .to(bow.position, { y: 1.8, duration: 0.9, ease: "power2.out" }, 0.8).to(bow.scale, { x: 0.01, y: 0.01, z: 0.01, duration: 0.9, ease: "power2.in" }, 0.8)
        .to(lid.position, { y: 3.1, x: 0.7, duration: 1.2, ease: "back.out(1.4)" }, 0.9).to(lid.rotation, { z: -0.5, x: 0.25, duration: 1.2 }, 0.9)
        .to(st, { speed: 0.18, duration: 1.2 }, 1.2)
        .to(disc.material, { opacity: 0.9, duration: 0.8 }, 1.1).to(beam.material, { opacity: 0.75, duration: 1 }, 1.1).to(inner.material, { opacity: 0.8, duration: 1 }, 1.1)
        .to(heart.scale, { x: 1.1, y: 1.1, z: 1.1, duration: 1.2, ease: "elastic.out(1,0.6)" }, 1.5).to(heart.position, { y: 2.3, duration: 1.4, ease: "power2.out" }, 1.5)
        .add(() => {
          if (live.gift !== r) return; const p = S.worldToScreen(new THREE.Vector3(g.position.x, g.position.y + 1.5, g.position.z));
          FX.confettiBurst(p.x, p.y, 160); FX.burst(p.x, p.y, "gold", 1.2); FX.rocket(p.x, p.y - 160, "gold"); if (AU.swell) AU.swell();
        }, 1.7);
      const b = S.poses.gift();
      tween(r, gs.to(S.camPos, { x: b.pos.x, y: b.pos.y + 0.5, z: b.pos.z - dist * 0.28, duration: 2.2, ease: "power2.inOut" }));
      later(r, 2.2, () => A.typeInto($("gMsg"), C.message || "", 55, () => A.revealBtn($("gNext"))));
    }
    go(r, 2.8, { x: 0, y: 1, z: 5 }, null);
  }

  /* ====================================================================
     PAGE 19 — THE ULTIMATE CELEBRATION (synced with the music beat)
     ==================================================================== */
  function beamTex() {
    const c = document.createElement("canvas"); c.width = 64; c.height = 256; const x = c.getContext("2d"), h = x.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, "rgba(255,255,255,0)"); h.addColorStop(0.5, "rgba(255,255,255,1)"); h.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = h; x.fillRect(0, 0, 64, 256); x.globalCompositeOperation = "destination-in";
    const v = x.createLinearGradient(0, 256, 0, 0); v.addColorStop(0, "rgba(0,0,0,.9)"); v.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = v; x.fillRect(0, 0, 64, 256);
    return new THREE.CanvasTexture(c);
  }
  function enterParty() {
    const C = X.party || {}, r = newPage("party", [0, 110, 0]), g = r.group;
    // stage floor + glowing ring
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6.5, 48), new THREE.MeshStandardMaterial({ color: 0x1a0b33, emissive: 0x2a1050, emissiveIntensity: 0.5, roughness: 0.5 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -2.6; g.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.2, 64), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = -2.58; g.add(ring);
    const fg = S.glowSprite("255,120,190", 12, 0.3); fg.position.set(0, -2, -1); g.add(fg);
    // light beams
    const bt = beamTex(), beams = [];
    [[-4, 0xff5fb0, 0.4], [4, 0x9b5cff, -0.4], [-2, 0xffd98a, 0.18], [2, 0xffffff, -0.18]].forEach((d) => {
      const geo = new THREE.PlaneGeometry(1.5, 10); geo.translate(0, 5, 0);
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: bt, color: d[1], transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      m.position.set(d[0], -2.5, -2); m.rotation.z = d[2]; g.add(m); beams.push(m);
    });
    // glowing balloons
    const geo = new THREE.SphereGeometry(0.55, 18, 14), knotG = new THREE.ConeGeometry(0.08, 0.14, 8), strG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.62, 0), new THREE.Vector3(0, -2.2, 0)]);
    const cols = [0xff5fb0, 0x9b5cff, 0xffd98a, 0xff8cc8, 0xc39bff], mats = cols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.22, metalness: 0.1, emissive: c, emissiveIntensity: 0.28 }));
    const strM = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 }), balloons = [];
    for (let i = 0; i < (mobile() ? 9 : 13); i++) {
      const b = new THREE.Group(), m = new THREE.Mesh(geo, mats[i % mats.length]); m.scale.y = 1.22; b.add(m);
      const k = new THREE.Mesh(knotG, mats[i % mats.length]); k.position.y = -0.7; k.rotation.x = Math.PI; b.add(k); b.add(new THREE.Line(strG, strM));
      b.userData = { x: rand(-4, 4), sp: rand(0.5, 1.0), ph: rand(0, TAU) }; b.position.set(b.userData.x, rand(-3, 6), rand(-3, 1.5)); g.add(b); balloons.push(b);
    }
    const gold = pts(mobile() ? 80 : 130, () => [rand(-6, 6), rand(-2.5, 7), rand(-4, 3)], 0.045, 2, 5, GOLD, WHITE); g.add(gold);
    // beat sync: uses the live music step when available, otherwise an internal 0.62s clock
    let lastStep = -1, acc = 0, fb = 0, pulse = 0;
    const beat = (n) => {
      pulse = 1; if (n % 4 === 0) FX.rocket(innerWidth * rand(0.2, 0.8), innerHeight * rand(0.15, 0.4)); if (n % 8 === 0) FX.confettiBurst(innerWidth * (Math.random() < 0.5 ? 0.15 : 0.85), innerHeight * 0.82, 70);
      gs.fromTo($("pTitle"), { scale: 1.07 }, { scale: 1, duration: 0.5, ease: "power2.out" });
    };
    S.addUpdater((dt, t) => {
      if (!g.visible) return;
      if (AU && AU.playing && AU.ctx && typeof AU.step === "number") { if (AU.step !== lastStep) { lastStep = AU.step; beat(AU.step); } } else { acc += dt; if (acc > 0.62) { acc -= 0.62; beat(++fb); } }
      pulse *= Math.pow(0.04, dt);
      balloons.forEach((b) => { const u = b.userData; b.position.y += u.sp * dt; if (b.position.y > 7.5) { b.position.y = -3.2; u.x = rand(-4, 4); }
        b.position.x = u.x + Math.sin(t * 0.8 + u.ph) * 0.35; b.scale.setScalar(1 + pulse * 0.1); b.rotation.z = Math.sin(t * 0.9 + u.ph) * 0.08; });
      beams.forEach((m, i) => { m.material.opacity = 0.2 + pulse * 0.3; m.rotation.z += Math.sin(t * 0.7 + i * 1.7) * 0.0016; });
      ring.material.opacity = 0.4 + pulse * 0.4; fg.material.opacity = 0.22 + pulse * 0.2; gold.rotation.y += dt * 0.12;
    });
    addDrift(r); seal(r);

    const d = S.fit(7.6, 9.2, 11.5); S.poses.party = () => S.frame(g.position.x, g.position.z, g.position.y + 0.8, d, 0.5); S.parallax = 0.5;
    FX.setAmbient({ hearts: 5, petals: 6 }); FX.setAuto(true, mobile() ? 0.4 : 0.6, "mix"); FX.confettiRain(50);
    $("pTitle").textContent = C.title || ""; $("pSub").textContent = C.sub || ""; $("pNext").textContent = C.cta || "Next"; $("pNext").classList.add("hidden");
    const rain = setInterval(() => { if (live.party === r) FX.confettiRain(mobile() ? 25 : 40); }, 6000); r.timers.push(rain);
    go(r, 2.6, { x: 0, y: 2, z: 5 }, { x: 3.2, y: 0.6 }); later(r, 9, () => A.revealBtn($("pNext")));
  }

  /* ====================================================================
     PAGE 20 — THE ETERNAL FINALE (stays on screen; replay restarts at page 1)
     ==================================================================== */
  function enterEternal() {
    const C = X.eternal || {}, r = newPage("eternal", [-100, 0, -100]), g = r.group, photos = SW.CONFIG.photos;
    // radiant rose-gold orb with glow layers
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.3, mobile() ? 28 : 40, mobile() ? 20 : 30),
      new THREE.MeshStandardMaterial({ color: 0xffd9bd, emissive: 0xff9a6a, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.1 })); g.add(orb);
    const glows = [S.glowSprite("255,200,120", 7, 0.4), S.glowSprite("255,120,190", 12, 0.26), S.glowSprite("155,100,255", 20, 0.2)]; glows.forEach((s) => { s.position.z = -0.8; g.add(s); });
    const rings = [0, 1].map((i) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(2.4 + i * 0.9, 0.012, 6, 90), new THREE.MeshBasicMaterial({ color: i ? 0xff9ac8 : 0xffd98a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.set(1.1 + i * 0.5, i * 0.7, 0); g.add(m); return m;
    });
    const spiral = pts(mobile() ? 180 : 300, (i) => { const a = i * 0.21, rr = 1.8 + (i % 60) * 0.06 + rand(-0.2, 0.2); return [Math.cos(a) * rr, rand(-2.6, 2.6), Math.sin(a) * rr]; }, 0.045, 2, 5, GOLD, PINK); g.add(spiral);
    // background composition: a slow ring of memory frames behind the orb
    const ringG = new THREE.Group(); ringG.position.z = -5; g.add(ringG);
    const nF = mobile() ? 8 : 12;
    for (let i = 0; i < nF; i++) {
      const f = S.makeFrame(Math.floor((i * photos.length) / nF), 1.0), a = (i / nF) * TAU;
      f.position.set(Math.cos(a) * 7, Math.sin(a * 2) * 0.8, Math.sin(a) * 3.5); f.userData.pic.material.transparent = true; f.userData.pic.material.opacity = 0.5; f.userData.glow.material.opacity = 0.12; ringG.add(f);
    }
    [["255,170,200", 40, -6, 5, -22, 0.16], ["255,210,130", 34, 6, -4, -26, 0.14]].forEach((d) => { const s = S.glowSprite(d[0], d[1], d[5]); s.position.set(d[2], d[3], d[4]); g.add(s); });
    S.addUpdater((dt, t) => {
      if (!g.visible) return; orb.rotation.y += dt * 0.15; const b = 1 + Math.sin(t * 0.9) * 0.04; orb.scale.setScalar(b);
      glows[0].material.opacity = 0.34 + Math.sin(t * 0.9) * 0.08; rings[0].rotation.z += dt * 0.12; rings[1].rotation.z -= dt * 0.09; spiral.rotation.y += dt * 0.07; ringG.rotation.y += dt * 0.05;
      ringG.children.forEach((f) => f.lookAt(S.camera.position));
    });
    addDrift(r); seal(r);

    const d = S.fit(6.6, 8.4, 9.5); S.poses.eternal = () => S.frame(g.position.x, g.position.z, g.position.y, d, 0.5); S.parallax = 0.5;
    FX.setAmbient({ hearts: 6, petals: 6, butterflies: 3 }); FX.setAuto(true, 0.2, "gold");

    // glowing typography
    const name = $("etName"), word = SW.CONFIG.name || "SWASTIKA";
    name.innerHTML = word.split("").map((ch) => '<span class="et-l">' + ch + "</span>").join(""); $("etSub").textContent = C.sub || ""; $("etMsg").textContent = ""; $("etReplay").textContent = C.replay || "Replay"; $("etReplay").classList.add("hidden");
    $("etReplay").onclick = () => { const b = document.getElementById("replayBtn"); if (b) b.click(); };   // reuse the original replay (restarts from page 1)
    tween(r, gs.fromTo($("etSub"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 1.4, delay: 0.8 }));
    tween(r, gs.fromTo(name.children, { y: 44, opacity: 0, rotationX: -80 }, { y: 0, opacity: 1, rotationX: 0, duration: 1, stagger: 0.09, delay: 1.3, ease: "back.out(2)" }));
    const lines = C.lines || []; let i = 0;
    const next = () => {
      if (live.eternal !== r) return;
      if (i >= lines.length) { A.revealBtn($("etReplay")); return; }
      const last = i === lines.length - 1, txt = lines[i++];
      A.typeInto($("etMsg"), txt, 55, () => { if (last) { FX.sparkle(innerWidth / 2, innerHeight * 0.3); next(); } else later(r, 2.2, next); });
    };
    go(r, 3.4, { x: 0, y: 0.8, z: 8 }, { x: 0.8, y: 0.3 }); later(r, 3.4, next);
    for (let k = 0; k < 3; k++) later(r, 1.2 + k * 0.6, () => FX.rocket(innerWidth * (0.2 + k * 0.3), innerHeight * (0.16 + (k % 2) * 0.1), "gold"));
  }

  /* ---------------- public API used by main.js ---------------- */
  const ENTER = { journey: enterJourney, sky: enterSky, gift: enterGift, party: enterParty, eternal: enterEternal };
  E.has = (n) => NAMES.indexOf(n) >= 0;
  E.enter = (n) => {
    if (live[n]) endPage(n);
    try { ENTER[n](); } catch (e) {
      console.error("page " + n, e); if (window.SWerr) window.SWerr("page " + n + ": " + e.message);
      endPage(n); S.setVisible([]); S.stage = n;            // keep the screen alive (stars + text) instead of freezing
    }
  };
  E.leave = (n) => { endPage(n); };
  E.init = function (api) {
    A = api; S = api.S; FX = api.FX; AU = api.AU; gs = api.gsap; $ = api.$;
    if (!SW.CONFIG_EXTRA && window.SWerr) window.SWerr("js/config-extra.js missing (page 16-20 texts will be empty)");
    NAMES.forEach((n) => { const s = document.createElement("section"); s.className = "stage"; s.id = "s-" + n; s.innerHTML = HTML[n]; document.body.appendChild(s); });
    const pc = document.createElement("div"); pc.id = "pageCount"; document.body.appendChild(pc); E.counter = pc;
  };
  E.onStage = function (i, name) {
    const pc = E.counter; if (!pc) return; const dots = document.getElementById("dots");
    pc.textContent = i + 1 + " / " + A.ORDER.length; pc.style.display = dots && dots.classList.contains("hidden") ? "none" : "block";
  };
})();
