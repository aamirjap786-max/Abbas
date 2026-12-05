/* ============================================================
   SCENE 3 — memories carousel, 3D birthday cake, final heart galaxy.
   Photos are drawn into small canvas textures (auto-downscaled for
   mobile). Missing photos get a pretty placeholder.
   ============================================================ */
(function () {
  const SW = (window.SW = window.SW || {});
  const S = SW.Scene, TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const OFF = { gallery: 50, cake: 100, final: -50 };

  /* ---------------- photo textures ---------------- */
  const PW = S.mobile ? 384 : 512, PH = Math.round((PW * 4) / 3);
  S.photoCanvas = []; S.photoTex = [];

  function drawPlaceholder(c, i) {
    const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, c.width, c.height);
    const pals = [["#ff5fb0", "#6a2aa8"], ["#9b5cff", "#e86aa8"], ["#ffb36b", "#d4478f"], ["#c39bff", "#ff5fb0"]];
    const p = pals[i % pals.length]; g.addColorStop(0, p[0]); g.addColorStop(1, p[1]);
    x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
    for (let k = 0; k < 40; k++) { x.fillStyle = "rgba(255,255,255," + rand(0.1, 0.5) + ")"; x.beginPath(); x.arc(rand(0, c.width), rand(0, c.height), rand(1, 4), 0, TAU); x.fill(); }
    x.fillStyle = "rgba(255,255,255,.92)"; x.font = "bold " + c.width * 0.34 + "px serif"; x.textAlign = "center"; x.textBaseline = "middle";
    x.fillText("♥", c.width / 2, c.height * 0.42);
    x.font = "600 " + c.width * 0.09 + "px sans-serif"; x.fillText("Photo " + (i + 1), c.width / 2, c.height * 0.68);
  }
  function drawCover(c, img) {
    const x = c.getContext("2d"), r = Math.max(c.width / img.width, c.height / img.height);
    const w = img.width * r, h = img.height * r; x.drawImage(img, (c.width - w) / 2, (c.height - h) * 0.4, w, h);
  }
  S.loadPhotos = function () {
    SW.CONFIG.photos.forEach((p, i) => {
      const c = document.createElement("canvas"); c.width = PW; c.height = PH; drawPlaceholder(c, i);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 2;
      S.photoCanvas[i] = c; S.photoTex[i] = t; c.dataset.real = "0";
      const img = new Image(); img.decoding = "async";
      img.onload = () => { drawCover(c, img); c.dataset.real = "1"; t.needsUpdate = true; };
      setTimeout(() => (img.src = p.src), 400 + i * (S.mobile ? 140 : 60));
    });
  };

  const goldMat = () => new THREE.MeshStandardMaterial({ color: 0xe8b45a, metalness: 0.9, roughness: 0.28, emissive: 0x7a4e12, emissiveIntensity: 0.45 });
  const frameGeo = new THREE.BoxGeometry(1.0, 1.0, 1.0);
  S.makeFrame = function (i, w) {
    const h = (w * 4) / 3, g = new THREE.Group();
    const border = new THREE.Mesh(frameGeo, goldMat()); border.scale.set(w + 0.14, h + 0.14, 0.07); border.position.z = -0.045; g.add(border);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: S.photoTex[i], side: THREE.DoubleSide })); g.add(pic);
    const glow = S.glowSprite("255,120,190", w * 2.4, 0.35); glow.position.z = -0.2; g.add(glow);
    g.userData = { pic, glow, border, index: i }; return g;
  };

  /* ================= GALLERY (cover-flow) ================= */
  function buildGallery() {
    const G = S.groups.gallery, n = SW.CONFIG.photos.length, FW = 1.4;
    G.position.set(OFF.gallery, 0, 0);
    const frames = [];
    for (let i = 0; i < n; i++) {
      const f = S.makeFrame(i, FW); f.visible = false; f.userData.ph = rand(0, TAU);
      G.add(f); frames.push(f); S.tapTargets.push(f);
      f.userData.onTap = () => { if (S.gallery.index === i) { if (S.gallery.onEnlarge) S.gallery.onEnlarge(i); } else S.gallery.setIndex(i); };
    }
    const m = 90, pos = new Float32Array(m * 3), col = new Float32Array(m * 3), sz = new Float32Array(m), ph = new Float32Array(m);
    for (let i = 0; i < m; i++) { pos.set([rand(-6, 6), rand(-4, 4), rand(-7, 1)], i * 3); col.set(Math.random() < 0.5 ? [1, 0.7, 0.9] : [1, 0.9, 0.6], i * 3); sz[i] = rand(2, 5); ph[i] = rand(0, 50); }
    const dust = S.makePoints(pos, col, sz, ph, 0.035); G.add(dust);
    const back = S.glowSprite("155,92,255", 14, 0.35); back.position.set(0, 0, -3); G.add(back);

    const gal = (S.gallery = { n, index: 0, pos: 0, target: 0, frames, dust });
    gal.setIndex = function (i) {
      i = ((i % n) + n) % n; let d = i - gal.index; if (d > n / 2) d -= n; if (d < -n / 2) d += n;
      gal.index = i; gal.target += d;
      gsap.to(gal, { pos: gal.target, duration: 0.85, ease: "power3.out", overwrite: true });
      if (gal.onChange) gal.onChange(i);
    };
    gal.next = () => gal.setIndex(gal.index + 1); gal.prev = () => gal.setIndex(gal.index - 1);
    S.addUpdater((dt, t) => {
      if (!G.visible) return;
      dust.rotation.y += dt * 0.04;
      for (let i = 0; i < n; i++) {
        const f = frames[i], u = f.userData;
        let o = i - gal.pos; o = (((o + n / 2) % n) + n) % n - n / 2;
        const ao = Math.abs(o), sg = o < 0 ? -1 : 1, near = Math.min(ao, 1);
        if (ao > 3.2) { f.visible = false; continue; }
        f.visible = true;
        const x = sg * (ao < 1 ? ao * 1.55 : 1.55 + (ao - 1) * 0.8);
        f.position.set(x, 0.08 + Math.sin(t * 0.9 + u.ph) * 0.06, -near * 0.9 - Math.max(0, ao - 1) * 0.35);
        f.rotation.y = -sg * near * 0.55;
        f.scale.setScalar(1.25 - near * 0.3 - Math.max(0, ao - 1) * 0.05);
        const fade = ao > 2.2 ? Math.max(0, 3.2 - ao) : 1;
        u.pic.material.opacity = fade; u.pic.material.transparent = fade < 1;
        u.pic.material.color.setScalar(1 - near * 0.38);
        u.glow.material.opacity = (0.12 + (1 - near) * 0.6) * fade;
      }
    });
    S.poses.gallery = () => S.frame(OFF.gallery, 0, 0.1, 5.4 / (2 * S.TAN), 0.42);
  }

  /* ================= CAKE ================= */
  function buildCake() {
    const G = S.groups.cake; G.position.set(OFF.cake, 0, 0);
    const cake = new THREE.Group(); G.add(cake); S.cake = { group: cake, candles: [], lit: true, wished: false };
    const seg = S.mobile ? 36 : 56;
    const mat = (c, e) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.05, emissive: e || c, emissiveIntensity: 0.18 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.4, 0.14, seg), goldMat()); plate.position.y = -0.07; cake.add(plate);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 0.45, 20), goldMat()); stand.position.y = -0.4; cake.add(stand);
    const layers = [{ r: 1.75, h: 0.85, c: 0xffa6d2, y: 0 }, { r: 1.3, h: 0.78, c: 0xfff1e6, y: 0.85 }, { r: 0.9, h: 0.7, c: 0xc89bff, y: 1.63 }];
    const dummy = new THREE.Object3D();
    const dripN = layers.reduce((a, L) => a + Math.round(L.r * 11), 0);
    const drips = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 8, 6), mat(0xffffff, 0xffc0e0), dripN); let di = 0;
    layers.forEach((L, k) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(L.r, L.r, L.h, seg), mat(L.c)); m.position.y = L.y + L.h / 2; cake.add(m);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(L.r + 0.06, L.r + 0.06, 0.1, seg), mat(0xffffff, 0xffd0ea)); top.position.y = L.y + L.h + 0.02; cake.add(top);
      const lip = new THREE.Mesh(new THREE.TorusGeometry(L.r + 0.02, 0.07, 8, seg), mat(0xffffff, 0xffd0ea)); lip.rotation.x = Math.PI / 2; lip.position.y = L.y + L.h; cake.add(lip);
      const nd = Math.round(L.r * 11);
      for (let i = 0; i < nd; i++) {
        const a = (i / nd) * TAU, dl = rand(0.12, 0.34);
        dummy.position.set(Math.cos(a) * (L.r + 0.01), L.y + L.h - dl / 2 - 0.05, Math.sin(a) * (L.r + 0.01)); dummy.scale.set(1, (dl + 0.16) / 0.16, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); drips.setMatrixAt(di++, dummy.matrix);
      }
      const np = Math.round(L.r * 14), pm = [0xffd98a, 0xffffff, 0xff5fb0][k];
      const pearls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6), new THREE.MeshStandardMaterial({ color: pm, metalness: 0.7, roughness: 0.2, emissive: pm, emissiveIntensity: 0.25 }), np);
      for (let i = 0; i < np; i++) { const a = (i / np) * TAU; dummy.position.set(Math.cos(a) * (L.r + 0.07), L.y + 0.22, Math.sin(a) * (L.r + 0.07)); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); pearls.setMatrixAt(i, dummy.matrix); }
      cake.add(pearls);
    });
    cake.add(drips);
    // cherries + roses on top tier
    const topY = 1.63 + 0.7 + 0.08;
    // candles
    const nC = 7, cr = 0.58, fl = S.cake.flames = [];
    const flameTex = S.glowTex([[0, "rgba(255,255,230,1)"], [0.25, "rgba(255,210,120,.9)"], [0.6, "rgba(255,120,60,.35)"], [1, "rgba(255,80,40,0)"]]);
    for (let i = 0; i < nC; i++) {
      const a = (i / nC) * TAU, cg = new THREE.Group(); cg.position.set(Math.cos(a) * cr, topY, Math.sin(a) * cr);
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.55, 12), mat([0xffd98a, 0xff7ab8, 0xffffff, 0xc39bff][i % 4]));
      stick.position.y = 0.275; cg.add(stick);
      const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 4), new THREE.MeshBasicMaterial({ color: 0x222222 })); wick.position.y = 0.59; cg.add(wick);
      const flame = new THREE.Group(); flame.position.y = 0.72;
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff4c8 })); core.scale.set(0.7, 1.5, 0.7); flame.add(core);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); halo.scale.set(0.7, 0.9, 1); flame.add(halo);
      cg.add(flame); cake.add(cg); fl.push({ flame, halo, core, ph: rand(0, 10), base: cg });
    }
    const center = new THREE.Group(); center.position.set(0, topY, 0);
    const heartTop = new THREE.Mesh(new THREE.ExtrudeGeometry(S.heartShape(), { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({ color: 0xff3f98, emissive: 0xff3f98, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.3 }));
    heartTop.scale.set(0.38, 0.38, 0.38); heartTop.position.y = 0.2; center.add(heartTop); cake.add(center); S.cake.heart = heartTop;
    // light from flames
    const light = new THREE.PointLight(0xffb070, 1.6, 9); light.position.set(0, topY + 0.9, 0); cake.add(light); S.cake.light = light;
    const glow = S.glowSprite("255,150,200", 9, 0.45); glow.position.set(0, 1.4, -1.2); G.add(glow);
    // table sparkle
    const m = 70, pos = new Float32Array(m * 3), col = new Float32Array(m * 3), sz = new Float32Array(m), ph = new Float32Array(m);
    for (let i = 0; i < m; i++) { pos.set([rand(-4, 4), rand(-1, 5), rand(-3, 1)], i * 3); col.set([1, 0.82, 0.6], i * 3); sz[i] = rand(2, 5); ph[i] = rand(0, 40); }
    S.cake.dust = S.makePoints(pos, col, sz, ph, 0.035); G.add(S.cake.dust);

    S.addUpdater((dt, t) => {
      if (!G.visible) return;
      cake.rotation.y += dt * 0.35; cake.position.y = Math.sin(t * 0.8) * 0.06;
      const c = S.cake;
      c.heart.rotation.y += dt * 1.4;
      fl.forEach((f, i) => {
        const k = c.lit ? 1 : 0, w = 1 + Math.sin(t * 14 + f.ph) * 0.12 + Math.sin(t * 23 + f.ph) * 0.06;
        f.flame.scale.y += (k * w * (c.wished ? 1.35 : 1) - f.flame.scale.y) * Math.min(1, dt * 12); f.flame.scale.x = f.flame.scale.z = Math.max(0.0001, f.flame.scale.y * 0.9);
        f.flame.rotation.z = Math.sin(t * 9 + f.ph) * 0.12; f.flame.visible = f.flame.scale.y > 0.02;
      });
      c.light.intensity += ((c.lit ? 1.5 + Math.sin(t * 12) * 0.2 + (c.wished ? 0.8 : 0) : 0) - c.light.intensity) * Math.min(1, dt * 6);
    });

    S.cake.relight = function () { S.cake.lit = true; S.cake.wished = false; };
    S.cake.wish = function () { S.cake.wished = true; };
    S.cake.blow = function () {
      S.cake.lit = false; S.cake.wished = false;
      return fl.map((f) => { const p = new THREE.Vector3(); f.flame.getWorldPosition(p); return S.worldToScreen(p); });
    };
    S.poses.cake = () => S.frame(OFF.cake, 0, 1.4, S.fit(4.9, 6.2, 6.5), 0.42);
  }

  /* ================= FINAL HEART GALAXY ================= */
  function buildFinal() {
    const G = S.groups.final; G.position.set(OFF.final, 0, 0);
    const n = S.mobile ? 5000 : 11000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
    const c1 = new THREE.Color(0xff3f98), c2 = new THREE.Color(0xffd98a), c3 = new THREE.Color(0xc39bff), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const t = rand(0, TAU), edge = Math.random() < 0.45;
      let hx = 16 * Math.pow(Math.sin(t), 3), hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const f = edge ? 1 - Math.pow(Math.random(), 3) * 0.06 : Math.sqrt(Math.random());
      hx *= f; hy *= f;
      const sc = 0.2, z = rand(-1.4, 1.4) * (edge ? 0.6 : 1);
      pos.set([hx * sc + rand(-0.05, 0.05), hy * sc + 0.25 + rand(-0.05, 0.05), z], i * 3);
      c.copy(c1).lerp(c3, Math.random() * 0.5); if (Math.random() < 0.22) c.copy(c2).lerp(c1, Math.random() * 0.4);
      col.set([c.r, c.g, c.b], i * 3); sz[i] = edge ? rand(2.4, 5.5) : rand(1.4, 3.8); ph[i] = rand(0, 60);
    }
    const heart = S.makePoints(pos, col, sz, ph, 0.04); G.add(heart);
    const halo = S.glowSprite("255,95,176", 14, 0.5); halo.position.z = -1.5; G.add(halo);
    const ngl = S.glowSprite("255,217,138", 7, 0.3); ngl.position.z = -0.5; G.add(ngl);

    // all photos float around the heart, fitted to the visible screen
    const photos = new THREE.Group(); G.add(photos); const total = SW.CONFIG.photos.length, fr = [];
    for (let i = 0; i < total; i++) {
      const f = S.makeFrame(i, 1.0); f.userData.ph = rand(0, TAU); f.userData.p0 = new THREE.Vector3(); photos.add(f); fr.push(f);
    }
    const pq = new THREE.Quaternion();
    function layout() {
      const d = finalDist(), halfW = S.TAN * S.aspect * d, halfH = S.TAN * d;
      const Rx = Math.min(halfW * 0.86, 7.5), Ry = Math.min(halfH * 0.58, 6), Rz = Rx * 0.75, sc = Math.max(0.6, Math.min(1.25, Rx / 3.6));
      fr.forEach((f, i) => {
        const y = 1 - (i / (total - 1)) * 2, rad = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
        f.userData.p0.set(Math.cos(a) * rad * Rx, y * Ry, Math.sin(a) * rad * Rz - 1.2); f.position.copy(f.userData.p0);
        f.userData.sc = sc;
      });
    }
    S.layouts.push(layout);
    S.final = { heart, photos, frames: fr, halo, ngl, layout };
    S.addUpdater((dt, t) => {
      if (!G.visible) return;
      heart.rotation.y = Math.sin(t * 0.35) * 0.5; const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 2.4)), 6) * 0.07;
      if (!S.final.growing) heart.scale.setScalar(beat);
      halo.material.opacity = 0.4 + Math.sin(t * 2.4) * 0.12;
      photos.rotation.y += dt * 0.12; pq.copy(photos.quaternion).invert();
      fr.forEach((f) => { f.position.y = f.userData.p0.y + Math.sin(t * 0.8 + f.userData.ph) * 0.15; f.quaternion.copy(pq).multiply(S.camera.quaternion); });
    });
    S.poses.final = () => S.frame(OFF.final, 0, 0.3, finalDist(), 0.5);
    S.final.intro = function () {
      layout(); S.final.growing = true;
      photos.children.forEach((f, i) => { f.scale.setScalar(0.001); gsap.to(f.scale, { x: f.userData.sc, y: f.userData.sc, z: f.userData.sc, duration: 1.1, delay: 0.5 + i * 0.07, ease: "back.out(1.6)" }); });
      heart.scale.setScalar(0.01); gsap.to(heart.scale, { x: 1, y: 1, z: 1, duration: 2.2, ease: "elastic.out(1,0.6)", onComplete: () => (S.final.growing = false) });
    };
    layout();
  }
  const finalDist = () => Math.max(S.fit(7.6, 8.6, 11), 11);

  /* ================= PHOTO GLOBE + PHOTO SPIRAL (3D diagrams) ================= */
  const OFFY = { globe: 70, helix: -70 };
  const V = THREE.Vector3;
  function uprightBasis(n) {
    const up = new V(0, 1, 0); let x = new V().crossVectors(up, n); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize();
    const y = new V().crossVectors(n, x).normalize(), m = new THREE.Matrix4().makeBasis(x, y, n.clone().normalize());
    return new THREE.Quaternion().setFromRotationMatrix(m);
  }
  const globeDist = () => 10.5;
  const helixDist = () => 11.5;
  function shade(f, spin) {
    const zc = f.userData.n.clone().applyQuaternion(spin.quaternion).z;
    f.userData.pic.material.color.setScalar(0.4 + 0.6 * Math.max(0, zc)); f.userData.glow.material.opacity = 0.1 + 0.4 * Math.max(0, zc);
  }
  function spinner(G, spin, st, auto) {
    S.addUpdater((dt) => {
      if (!G.visible) return;
      spin.rotation.y += (auto + st.vel) * dt; st.vel *= Math.pow(0.9, dt * 60);
      st.frames.forEach((f) => shade(f, spin));
    });
  }
  function buildGlobe() {
    const G = S.groups.globe, n = SW.CONFIG.photos.length; G.position.set(0, OFFY.globe, 0);
    const spin = new THREE.Group(); spin.rotation.x = 0.18; G.add(spin); const fr = [];
    for (let i = 0; i < n; i++) {
      const f = S.makeFrame(i, 1.0), y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
      f.userData.n = new V(Math.cos(a) * rad, y, Math.sin(a) * rad); f.quaternion.copy(uprightBasis(f.userData.n));
      f.userData.onTap = () => { if (S.globe.onPick) S.globe.onPick(i); };
      spin.add(f); fr.push(f); S.tapTargets.push(f);
    }
    const core = S.glowSprite("255,95,176", 4.5, 0.45); G.add(core);
    const heart = new THREE.Mesh(new THREE.ExtrudeGeometry(S.heartShape(), { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({ color: 0xff3f98, emissive: 0xff3f98, emissiveIntensity: 0.5, roughness: 0.35 }));
    heart.geometry.center(); heart.scale.setScalar(1.1); G.add(heart);
    const m = 80, pos = new Float32Array(m * 3), col = new Float32Array(m * 3), sz = new Float32Array(m), ph = new Float32Array(m);
    for (let i = 0; i < m; i++) { const v = new V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(3, 6)); pos.set([v.x, v.y, v.z], i * 3); col.set([1, 0.8, 0.9], i * 3); sz[i] = rand(2, 5); ph[i] = rand(0, 40); }
    G.add(S.makePoints(pos, col, sz, ph, 0.035));
    const st = (S.globe = { group: G, spin, frames: fr, vel: 0 });
    S.layouts.push(() => {
      const d = globeDist(), R = Math.min(S.TAN * S.aspect * d * 0.8, S.TAN * d * 0.4, 4.4);
      fr.forEach((f) => { f.position.copy(f.userData.n).multiplyScalar(R); f.scale.setScalar(R * 0.58); });
      heart.scale.setScalar(R * 0.5); core.scale.set(R * 2.4, R * 2.4, 1);
    });
    S.addUpdater((dt, t) => { heart.rotation.y += dt * 1.2; const b = 1 + Math.pow(Math.max(0, Math.sin(t * 2.4)), 6) * 0.12; core.material.opacity = 0.3 + 0.12 * b; });
    spinner(G, spin, st, 0.28);
    S.poses.globe = () => S.frame(0, 0, OFFY.globe, globeDist(), 0.47);
  }
  function buildHelix() {
    const G = S.groups.helix, total = SW.CONFIG.photos.length, n = Math.min(18, total); G.position.set(0, OFFY.helix, 0);
    const spin = new THREE.Group(); G.add(spin); const fr = [];
    for (let i = 0; i < n; i++) {
      const idx = Math.floor((i * total) / n), f = S.makeFrame(idx, 1.0);
      f.userData.k = i >> 1; f.userData.a = (i >> 1) * 0.66 + (i % 2) * Math.PI; f.userData.n = new V(Math.cos(f.userData.a), 0, Math.sin(f.userData.a));
      f.quaternion.copy(uprightBasis(f.userData.n)); f.userData.onTap = () => { if (S.helix.onPick) S.helix.onPick(idx); };
      spin.add(f); fr.push(f); S.tapTargets.push(f);
    }
    const axis = S.glowSprite("255,150,210", 3, 0.3); G.add(axis);
    const m = 90, pos = new Float32Array(m * 3), col = new Float32Array(m * 3), sz = new Float32Array(m), ph = new Float32Array(m);
    for (let i = 0; i < m; i++) { const a = rand(0, TAU), r = rand(0.5, 3.5); pos.set([Math.cos(a) * r, rand(-6, 6), Math.sin(a) * r], i * 3); col.set(Math.random() < 0.5 ? [1, 0.7, 0.9] : [1, 0.9, 0.6], i * 3); sz[i] = rand(2, 5); ph[i] = rand(0, 40); }
    G.add(S.makePoints(pos, col, sz, ph, 0.035));
    const st = (S.helix = { group: G, spin, frames: fr, vel: 0 });
    S.layouts.push(() => {
      const d = helixDist(), halfH = S.TAN * d, halfW = S.TAN * S.aspect * d, levels = n / 2;
      const Rh = Math.min(halfW * 0.6, 3.6), sp = (halfH * 1.35) / (levels - 1), s = Math.min(sp * 1.15, Rh * 0.8, 1.9);
      axis.scale.set(Rh * 3, halfH * 2.2, 1);
      fr.forEach((f) => { f.position.set(Math.cos(f.userData.a) * Rh, (f.userData.k - (levels - 1) / 2) * sp, Math.sin(f.userData.a) * Rh); f.scale.setScalar(s); });
    });
    spinner(G, spin, st, 0.32);
    S.poses.helix = () => S.frame(0, 0, OFFY.helix, helixDist(), 0.48);
  }

  S.initScene3 = function () { S.loadPhotos(); S.spinAdd = (dx) => { if (S.spinTarget) S.spinTarget.vel += dx * 0.012; }; [buildGallery, buildCake, buildFinal, buildGlobe, buildHelix].forEach((fn) => { try { fn(); } catch (e) { console.error(fn.name, e); if (window.SWerr) window.SWerr(fn.name + ": " + e.message); } }); };
})();
