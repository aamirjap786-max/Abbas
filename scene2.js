/* ============================================================
   SCENE 2 — floating 3D envelope (intro) + homepage world:
   glowing 3D title, fantasy castle, glass dome with pink rose.
   ============================================================ */
(function () {
  const SW = (window.SW = window.SW || {});
  const S = SW.Scene, TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  function gradTex(c1, c2) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 256; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, c1); g.addColorStop(1, c2);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    x.globalAlpha = 0.18; x.strokeStyle = "#fff"; for (let i = -256; i < 512; i += 22) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 256, 256); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  /* ================= ENVELOPE ================= */
  function buildEnvelope() {
    const G = S.groups.env, W = 3.2, H = 2.1;
    const root = new THREE.Group(); G.add(root);

    const back = new THREE.Mesh(new THREE.PlaneGeometry(W, H),
      new THREE.MeshStandardMaterial({ map: gradTex("#e873b0", "#a14ad8"), roughness: 0.45, metalness: 0.15, emissive: 0x551a66, emissiveIntensity: 0.2 }));
    root.add(back);

    const card = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.88, H * 0.82),
      new THREE.MeshStandardMaterial({ color: 0xfff3e4, roughness: 0.8, emissive: 0xffd9c0, emissiveIntensity: 0.2, side: THREE.DoubleSide }));
    card.position.set(0, 0, 0.02); root.add(card);
    // little gold heart on card
    const ch = new THREE.Mesh(new THREE.ShapeGeometry(S.heartShape()), new THREE.MeshBasicMaterial({ color: 0xff5fb0 }));
    ch.scale.set(0.5, 0.5, 1); ch.position.set(0, 0, 0.03); card.add(ch);

    const fs = new THREE.Shape();
    fs.moveTo(-W / 2, H / 2); fs.lineTo(0, -0.06); fs.lineTo(W / 2, H / 2); fs.lineTo(W / 2, -H / 2); fs.lineTo(-W / 2, -H / 2); fs.closePath();
    const front = new THREE.Mesh(new THREE.ShapeGeometry(fs),
      new THREE.MeshStandardMaterial({ map: gradTex("#f58cc4", "#b562e6"), roughness: 0.4, metalness: 0.2, emissive: 0x6a2078, emissiveIntensity: 0.2 }));
    front.position.z = 0.05; root.add(front);

    const flapPivot = new THREE.Group(); flapPivot.position.set(0, H / 2, 0.06); root.add(flapPivot);
    const ts = new THREE.Shape(); ts.moveTo(-W / 2, 0); ts.lineTo(W / 2, 0); ts.lineTo(0, -H / 2 - 0.02); ts.closePath();
    const flap = new THREE.Mesh(new THREE.ShapeGeometry(ts),
      new THREE.MeshStandardMaterial({ map: gradTex("#ffc4e1", "#d77be8"), roughness: 0.35, metalness: 0.2, side: THREE.DoubleSide, emissive: 0x7a2a88, emissiveIntensity: 0.2 }));
    flapPivot.add(flap);

    // gold wax seal
    const seal = new THREE.Group(); seal.position.set(0, -H / 2 + 0.06, 0.02); flapPivot.add(seal);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.07, 28),
      new THREE.MeshStandardMaterial({ color: 0xe8b45a, metalness: 0.9, roughness: 0.25, emissive: 0x8a5a10, emissiveIntensity: 0.2 }));
    disc.rotation.x = Math.PI / 2; seal.add(disc);
    const sh = new THREE.Mesh(new THREE.ShapeGeometry(S.heartShape()), new THREE.MeshBasicMaterial({ color: 0xa3174f }));
    sh.scale.set(0.36, 0.36, 1); sh.position.z = 0.045; seal.add(sh);

    // aura
    const aura = S.glowSprite("255,95,176", 6.5, 0.45); aura.position.z = -0.6; root.add(aura);
    const aura2 = S.glowSprite("255,217,138", 4, 0.2); aura2.position.z = -0.4; root.add(aura2);

    // orbiting sparkles
    const n = 70, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU), r = rand(2.2, 3.8);
      pos.set([Math.cos(a) * r, rand(-1.8, 1.8), Math.sin(a) * r * 0.5], i * 3);
      col.set(Math.random() < 0.5 ? [1, 0.85, 0.55] : [1, 0.6, 0.85], i * 3); sz[i] = rand(3, 7); ph[i] = rand(0, 50);
    }
    const sparks = S.makePoints(pos, col, sz, ph, 0.035); root.add(sparks);

    S.envelope = { root, flapPivot, card, aura, sparks, W, H, opened: false };
    S.addUpdater((dt, t) => {
      if (!G.visible) return;
      const e = S.envelope;
      if (!e.opened) { root.position.y = Math.sin(t * 1.2) * 0.14; root.rotation.y = Math.sin(t * 0.7) * 0.2; root.rotation.z = Math.sin(t * 0.9) * 0.04; }
      sparks.rotation.y += dt * 0.35;
    });

    S.tapTargets.push(root); root.userData.onTap = () => { if (S.onEnvelopeTap) S.onEnvelopeTap(); };

    // opening timeline -> Promise
    S.envelope.open = function () {
      S.envelope.opened = true;
      return new Promise((res) => {
        const tl = gsap.timeline({ onComplete: res });
        tl.to(root.position, { y: 0, duration: 0.5 }, 0)
          .to(root.rotation, { x: 0, y: 0, z: 0, duration: 0.6, ease: "power2.out" }, 0)
          .to(root.scale, { x: 1.08, y: 1.08, z: 1.08, duration: 0.5, ease: "back.out(2)" }, 0)
          .to(flapPivot.rotation, { x: Math.PI, duration: 0.9, ease: "power2.inOut" }, 0.35)
          .to(card.position, { y: 1.35, duration: 0.9, ease: "power2.out" }, 1.05)
          .to(card.position, { z: 0.4, duration: 0.5, ease: "power1.in" }, 1.5)
          .to(aura.material, { opacity: 0.7, duration: 0.8 }, 1.0)
          .to(aura.scale, { x: 15, y: 15, duration: 1.2, ease: "power2.in" }, 1.6)
          .to(root.scale, { x: 4, y: 4, z: 4, duration: 1.0, ease: "power3.in" }, 1.9)
          .to(root.position, { z: 6, duration: 1.0, ease: "power3.in" }, 1.9);
      });
    };
    S.envelope.reset = function () {
      gsap.killTweensOf([root.position, root.scale, root.rotation, flapPivot.rotation, card.position, aura.scale, aura.material]);
      root.position.set(0, 0, 0); root.scale.set(1, 1, 1); flapPivot.rotation.x = 0; card.position.set(0, 0, 0.02);
      aura.scale.set(6.5, 6.5, 1); aura.material.opacity = 0.45; S.envelope.opened = false;
    };
  }

  /* ================= CASTLE ================= */
  function buildCastle() {
    const G = S.groups.home, castle = new THREE.Group();
    const stone = new THREE.MeshStandardMaterial({ color: 0x6b3a96, roughness: 0.7, emissive: 0x3a1460, emissiveIntensity: 0.28 });
    const roofM = new THREE.MeshStandardMaterial({ color: 0xff5fb0, roughness: 0.4, metalness: 0.3, emissive: 0xb02a78, emissiveIntensity: 0.28 });
    const roofG = new THREE.MeshStandardMaterial({ color: 0xffd98a, roughness: 0.3, metalness: 0.7, emissive: 0x9a6a20, emissiveIntensity: 0.28 });
    const winM = new THREE.MeshBasicMaterial({ color: 0xffe7a8 });

    function tower(x, z, r, h, roof, rm) {
      const t = new THREE.Group(); t.position.set(x, 0, z);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.08, h, 14), stone); b.position.y = h / 2; t.add(b);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(r * 1.3, roof, 14), rm || roofM); rf.position.y = h + roof / 2; t.add(rf);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 6), roofG); fl.position.y = h + roof + 0.1; t.add(fl);
      for (let i = 0; i < 2; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.28, r * 0.5), winM); w.position.set(0, h * (0.45 + i * 0.28), r * 1.02); t.add(w); }
      return t;
    }
    // keep
    const keep = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.6, 1.2), stone); keep.position.y = 0.8; castle.add(keep);
    for (let i = -4; i <= 4; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.2), stone); m.position.set(i * 0.23, 1.7, 0.5); castle.add(m); }
    const gate = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20, 0, Math.PI), winM); gate.position.set(0, 0.0, 0.61); gate.scale.set(1, 1.5, 1);
    castle.add(gate);
    castle.add(tower(-1.35, 0, 0.42, 2.3, 1.2)); castle.add(tower(1.35, 0, 0.42, 2.3, 1.2));
    castle.add(tower(0, -0.1, 0.5, 3.1, 1.7, roofG)); castle.add(tower(-2.2, 0.2, 0.3, 1.5, 0.9)); castle.add(tower(2.2, 0.2, 0.3, 1.5, 0.9));
    // windows on keep
    [-0.6, 0.6].forEach((x) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.34), winM); w.position.set(x, 1.05, 0.61); castle.add(w); });
    // hill
    const hill = new THREE.Mesh(new THREE.SphereGeometry(3.6, 24, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3d1a66, roughness: 1, emissive: 0x240a40, emissiveIntensity: 0.28 }));
    hill.scale.set(1.3, 0.35, 0.6); hill.position.y = -0.4; castle.add(hill);
    const halo = S.glowSprite("255,140,210", 9, 0.28); halo.position.set(0, 2, -0.5); castle.add(halo);
    castle.scale.setScalar(S.mobile ? 0.78 : 0.95);
    castle.position.set(0, -2.0, -7);
    G.add(castle); S.castle = castle;
    S.addUpdater((dt, t) => { halo.material.opacity = 0.26 + Math.sin(t * 0.8) * 0.06; });
  }

  /* ================= GLASS DOME + ROSE ================= */
  function buildDome() {
    const G = S.groups.home, grp = new THREE.Group(); grp.position.set(0, -1.9, 1.2);
    const gold = new THREE.MeshStandardMaterial({ color: 0xe8b45a, metalness: 0.95, roughness: 0.22, emissive: 0x6a4410, emissiveIntensity: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 0.22, 40), gold); base.position.y = 0.11; grp.add(base);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.045, 10, 48), gold); ring.rotation.x = Math.PI / 2; ring.position.y = 0.23; grp.add(ring);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.0, 36, 24, 0, TAU, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xffd6f0, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false, emissive: 0xff7ac0, emissiveIntensity: 0.12 }));
    dome.position.y = 0.23; dome.scale.y = 1.25; grp.add(dome);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(1.012, 24, 16, 0.3, 0.7, 0.35, 0.8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    shine.position.y = 0.23; shine.scale.y = 1.25; grp.add(shine);

    // rose: rings of cupped petals
    const rose = new THREE.Group(); rose.position.y = 0.95; grp.add(rose);
    const petalGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 0.9, 0.05, Math.PI * 0.55);
    const cols = [0xff2f8f, 0xff4aa0, 0xff6bb2, 0xff86c2];
    const rings = [[3, 0.14, 0.2], [4, 0.22, 0.36], [5, 0.3, 0.52], [6, 0.38, 0.7]];
    rings.forEach((r, k) => {
      for (let i = 0; i < r[0]; i++) {
        const m = new THREE.Mesh(petalGeo, new THREE.MeshStandardMaterial({ color: cols[k], roughness: 0.45, metalness: 0.1, emissive: cols[k], emissiveIntensity: 0.35, side: THREE.DoubleSide }));
        m.scale.set(r[1], r[1] * 1.15, r[1] * 0.55); m.position.y = 0.34 - k * 0.07;
        const a = (i / r[0]) * TAU + k * 0.5; m.rotation.set(0, a, 0); m.translateZ(r[1] * 0.55); m.rotateX(-0.15 - k * 0.25);
        rose.add(m);
      }
    });
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), new THREE.MeshStandardMaterial({ color: 0xff1f7a, emissive: 0xff1f7a, emissiveIntensity: 0.6 }));
    bud.position.y = 0.38; rose.add(bud);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.75, 8), new THREE.MeshStandardMaterial({ color: 0x2f9a6a, emissive: 0x0a4a30, emissiveIntensity: 0.5 }));
    stem.position.y = -0.05; rose.add(stem);
    const leafG = new THREE.SphereGeometry(1, 10, 8); [-1, 1].forEach((s) => {
      const l = new THREE.Mesh(leafG, new THREE.MeshStandardMaterial({ color: 0x3fc088, emissive: 0x0a5a38, emissiveIntensity: 0.5 }));
      l.scale.set(0.2, 0.05, 0.09); l.position.set(s * 0.17, -0.14, 0); l.rotation.z = s * 0.5; rose.add(l);
    });
    const glow = S.glowSprite("255,95,176", 4.2, 0.4); glow.position.y = 0.95; grp.add(glow);

    // sparkles inside glass
    const n = 40, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
    for (let i = 0; i < n; i++) { const a = rand(0, TAU), r = rand(0.1, 0.8); pos.set([Math.cos(a) * r, rand(0.3, 1.6), Math.sin(a) * r], i * 3); col.set([1, 0.8, 0.9], i * 3); sz[i] = rand(2, 5); ph[i] = rand(0, 40); }
    const sp = S.makePoints(pos, col, sz, ph, 0.035); grp.add(sp);

    // falling petal inside
    const fp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff7ab8 })); fp.scale.set(1, 0.3, 0.7); grp.add(fp);
    G.add(grp); S.dome = grp;
    grp.userData.onTap = () => { S.pop(grp, 1.12); if (SW.FX) { const p = S.worldToScreen(rose.getWorldPosition(new THREE.Vector3())); SW.FX.sparkle(p.x, p.y); } };
    S.tapTargets.push(grp);
    grp.scale.setScalar(S.mobile ? 0.95 : 1.05);
    S.addUpdater((dt, t) => {
      rose.rotation.y += dt * 0.4; sp.rotation.y -= dt * 0.2; glow.material.opacity = 0.36 + Math.sin(t * 1.6) * 0.1;
      const k = (t * 0.25) % 1; fp.position.set(Math.sin(t * 2) * 0.25, 1.4 - k * 1.1, Math.cos(t * 2) * 0.25); fp.rotation.set(t * 2, t, 0);
    });
  }

  /* ================= TITLE ================= */
  function buildTitle() {
    const G = S.groups.home, C = SW.CONFIG;
    const a = S.textTex(["HAPPY", "BIRTHDAY"], "900 {s}px 'Cinzel Decorative', serif", [[0, "#ffffff"], [0.45, "#ffd0ea"], [0.5, "#ffc2e2"], [1, "#ff5fb0"]]);
    const b = S.textTex([C.name], "900 {s}px 'Cinzel Decorative', serif", [[0, "#fff6d8"], [0.5, "#ffd98a"], [1, "#ff9ac8"]]);
    const grp = new THREE.Group();
    const w1 = 5.3, h1 = w1 / a.aspect, w2 = 5.5, h2 = w2 / b.aspect, total = h1 + h2 + 0.3;
    const m1 = new THREE.Mesh(new THREE.PlaneGeometry(w1, h1), new THREE.MeshBasicMaterial({ map: a.tex, transparent: true, depthWrite: false }));
    m1.position.y = total / 2 - h1 / 2;
    const m2 = new THREE.Mesh(new THREE.PlaneGeometry(w2, h2), new THREE.MeshBasicMaterial({ map: b.tex, transparent: true, depthWrite: false }));
    m2.position.y = -total / 2 + h2 / 2;
    const glow = S.glowSprite("255,95,176", 9, 0.3); glow.scale.set(9, total + 2.5, 1); glow.position.z = -0.4;
    grp.add(glow, m1, m2); grp.position.z = 1; grp.userData = { total: total, baseY: 3, sc: 1 };
    G.add(grp); S.title = { grp, m1, m2, glow };
    S.addUpdater((dt, t) => { if (!G.visible) return; grp.rotation.y = Math.sin(t * 0.5) * 0.1; grp.position.y = grp.userData.baseY + Math.sin(t * 0.9) * 0.06; glow.material.opacity = 0.26 + Math.sin(t * 1.4) * 0.08; });
  }

  // aspect-aware placement of title / castle / dome (fits portrait phones AND landscape tablets)
  S.homeDist = () => S.fit(5.8, 10.6, 8);
  function layoutHome() {
    const d = S.homeDist(), H = 2 * S.TAN * d, halfW = S.TAN * S.aspect * d;
    if (S.title) {
      const T = S.title.grp, tot = T.userData.total;
      const sc = Math.min(1, (0.30 * H) / tot, (halfW * 2 * 0.94) / 5.5);
      T.userData.sc = sc; T.scale.setScalar(sc); T.userData.baseY = 0.355 * H - (tot * sc) / 2;
    }
    if (S.dome) {
      const Hd = 2 * S.TAN * (d - 1.2), ds = Math.max(0.7, Math.min(1.5, (0.26 * Hd) / 1.75, (halfW * 0.5) / 1.05));
      S.dome.userData.sc = ds; S.dome.scale.setScalar(ds); S.dome.userData.y0 = -0.27 * Hd; S.dome.position.y = S.dome.userData.y0;
    }
    if (S.castle) {
      const Hc = 2 * S.TAN * (d + 7), hwc = S.TAN * S.aspect * (d + 7), cs = Math.max(0.6, Math.min(1.6, (hwc * 2 * 0.92) / 5.2, (0.3 * Hc) / 4.8));
      S.castle.scale.setScalar(cs); S.castle.userData.y0 = -0.27 * Hc + 0.4 * cs; S.castle.position.y = S.castle.userData.y0;
    }
  }

  /* ================= POSES ================= */
  S.initScene2 = function () {
    S.layouts.push(layoutHome);
    [buildEnvelope, buildCastle, buildDome, buildTitle].forEach((fn) => { try { fn(); } catch (e) { console.error(fn.name, e); if (window.SWerr) window.SWerr(fn.name + ": " + e.message); } });
    try { layoutHome(); } catch (e) { console.error(e); }
    S.poses.intro = () => S.frame(0, 0, 0, S.fit(4.6, 4.4, 6.5), 0.40);
    S.poses.home = () => S.frame(0, 0, 0, S.homeDist(), 0.5);
    S.poses.galaxy = () => S.frame(0, -2, 0, 9.5, 0.5);
  };
})();
