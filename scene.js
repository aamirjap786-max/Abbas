/* ============================================================
   SCENE (core) — renderer, camera flights, galaxy environment,
   planets, moon, floating 3D hearts, tap handling.
   Other scene files (scene2.js, scene3.js) plug into SW.Scene.
   ============================================================ */
(function () {
  const SW = (window.SW = window.SW || {});
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const FOV = 60;
  const TAN = Math.tan((FOV * Math.PI) / 360);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const S = (SW.Scene = {
    mobile: /Android|iPhone|iPad|Mobi/i.test(navigator.userAgent),
    updaters: [], tapTargets: [], groups: {}, stage: "intro",
    TAN: TAN, layouts: [], camPos: null, camTarget: null, ptr: { x: 0, y: 0, sx: 0, sy: 0 }, aspect: 1, time: 0
  });

  /* ---------------- helpers ---------------- */
  S.addUpdater = (fn) => S.updaters.push(fn);

  S.glowTex = function (stops) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    (stops || [[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,140,200,.5)"], [1, "rgba(255,95,176,0)"]])
      .forEach((s) => g.addColorStop(s[0], s[1]));
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  };
  S.glowSprite = function (rgb, scale, opacity) {
    const m = new THREE.SpriteMaterial({
      map: S.glowTex([[0, "rgba(" + rgb + ",1)"], [0.35, "rgba(" + rgb + ",.35)"], [1, "rgba(" + rgb + ",0)"]]),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: opacity == null ? 1 : opacity
    });
    const s = new THREE.Sprite(m); s.scale.set(scale, scale, 1); return s;
  };

  // canvas text -> texture. lines: ["HAPPY","BIRTHDAY"], returns {tex, aspect}
  S.textTex = function (lines, font, colors, pad) {
    const c = document.createElement("canvas"), x = c.getContext("2d");
    const size = 220; x.font = font.replace("{s}", size);
    let w = 0; lines.forEach((l) => (w = Math.max(w, x.measureText(l).width)));
    pad = pad || 40; const lh = size * 1.12;
    c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(lh * lines.length + pad * 2);
    x.font = font.replace("{s}", size); x.textAlign = "center"; x.textBaseline = "middle";
    const g = x.createLinearGradient(0, 0, 0, c.height);
    (colors || [[0, "#ffffff"], [0.5, "#ffc2e2"], [1, "#ff5fb0"]]).forEach((s) => g.addColorStop(s[0], s[1]));
    x.fillStyle = g;
    lines.forEach((l, i) => x.fillText(l, c.width / 2, pad + lh * (i + 0.5)));
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
    return { tex: t, aspect: c.width / c.height };
  };

  S.heartShape = function () {
    const s = new THREE.Shape();
    s.moveTo(0, -0.45); s.bezierCurveTo(-0.55, -0.05, -0.45, 0.45, 0, 0.2);
    s.bezierCurveTo(0.45, 0.45, 0.55, -0.05, 0, -0.45); return s;
  };

  // twinkling point cloud (stars, spiral galaxy, heart galaxy)
  S.makePoints = function (pos, col, size, phase, pxScale) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("size", new THREE.BufferAttribute(size, 1));
    g.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPx: { value: S.dpr || 1 }, uScale: { value: pxScale || 1 }, uAlpha: { value: 1 } },
      vertexShader:
        "attribute float size;attribute float phase;attribute vec3 color;varying vec3 vC;varying float vT;" +
        "uniform float uTime;uniform float uPx;uniform float uScale;" +
        "void main(){vC=color;vT=0.55+0.45*sin(uTime*1.6+phase);" +
        "vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*uScale*uPx*(300.0/-mv.z)*(0.8+0.4*vT);" +
        "gl_Position=projectionMatrix*mv;}",
      fragmentShader:
        "varying vec3 vC;varying float vT;uniform float uAlpha;" +
        "void main(){float d=length(gl_PointCoord-0.5);float a=smoothstep(0.5,0.0,d);a=a*a*1.6;" +
        "gl_FragColor=vec4(vC,min(1.0,a*0.8)*vT*uAlpha);}",
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false;
    S.addUpdater((dt, t) => (m.uniforms.uTime.value = t));
    p.userData.mat = m; return p;
  };

  S.fit = function (w, h, min) {
    const a = S.aspect;
    return Math.max(w / 2 / (TAN * a), h / 2 / TAN, min || 0);
  };

  // camera pose so that object (x,yObj,z) sits at screen-top-fraction `frac` at distance `dist`
  S.frame = function (x, z, yObj, dist, frac) {
    const H = 2 * TAN * dist, ly = yObj - (0.5 - frac) * H;
    return { pos: new THREE.Vector3(x, ly, z + dist), look: new THREE.Vector3(x, ly, z) };
  };
  S.worldToScreen = function (v) {
    const p = v.clone().project(S.camera);
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  };

  /* ---------------- init ---------------- */
  S.init = function (canvas) {
    S.canvas = canvas;
    S.dpr = Math.min(window.devicePixelRatio || 1, S.mobile ? 1.25 : 2);
    const r = (S.renderer = new THREE.WebGLRenderer({ canvas, antialias: !S.mobile, alpha: true, powerPreference: "high-performance" }));
    r.setPixelRatio(S.dpr); r.setClearColor(0x000000, 0);
    r.outputEncoding = THREE.sRGBEncoding; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;

    S.scene = new THREE.Scene();
    S.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 2000);
    S.camPos = new THREE.Vector3(0, 0, 8); S.camTarget = new THREE.Vector3(0, 0, 0);

    // lights
    S.scene.add(new THREE.AmbientLight(0x6a4aa8, 0.5));
    const key = new THREE.DirectionalLight(0xffc8e6, 0.55); key.position.set(4, 6, 8); S.scene.add(key);
    const rim = new THREE.PointLight(0xff5fb0, 0.55, 40); rim.position.set(-6, 2, 4); S.scene.add(rim);
    const rim2 = new THREE.PointLight(0x9b5cff, 0.45, 40); rim2.position.set(6, -2, 2); if (!S.mobile) S.scene.add(rim2);
    S.lights = { key, rim, rim2 };

    ["env", "home", "planets", "gallery", "cake", "final", "globe", "helix"].forEach((n) => {
      const g = new THREE.Group(); g.name = n; g.visible = false; S.scene.add(g); S.groups[n] = g;
    });

    buildStars(); buildNebula(); buildSpiral(); buildPlanets(); buildHearts();
    S.resize(); window.addEventListener("resize", S.resize);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) S.clockLast = performance.now(); });
    S.clockLast = performance.now();
    requestAnimationFrame(S.loop);
  };

  S.resize = function () {
    const w = window.innerWidth, h = window.innerHeight;
    S.renderer.setSize(w, h, false); S.aspect = w / h;
    S.camera.aspect = S.aspect; S.camera.updateProjectionMatrix();
    S.layouts.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    if (S.applyPose) S.applyPose();
  };

  /* ---------------- environment ---------------- */
  function buildStars() {
    const n = S.mobile ? 1700 : 3200, pos = new Float32Array(n * 3), col = new Float32Array(n * 3),
      sz = new Float32Array(n), ph = new Float32Array(n);
    const pal = [[1, 1, 1], [1, 0.72, 0.88], [0.78, 0.65, 1], [1, 0.9, 0.6], [1, 0.55, 0.82]];
    for (let i = 0; i < n; i++) {
      const r = rand(260, 640), a = rand(0, TAU), b = Math.acos(rand(-1, 1));
      pos.set([r * Math.sin(b) * Math.cos(a), r * Math.sin(b) * Math.sin(a), r * Math.cos(b)], i * 3);
      const c = pal[(Math.random() * pal.length) | 0]; col.set(c, i * 3);
      sz[i] = Math.random() < 0.07 ? rand(9, 16) : rand(2.2, 6.2); ph[i] = rand(0, 100);
    }
    S.stars = S.makePoints(pos, col, sz, ph, 1); S.scene.add(S.stars);
    S.addUpdater((dt) => { S.stars.rotation.y += dt * 0.004; S.stars.rotation.x += dt * 0.0015; });
  }

  function buildNebula() {
    S.nebula = new THREE.Group();
    const defs = [
      ["255,70,170", 260, -260, 40, -120, 0.38], ["150,80,255", 300, 140, -30, -200, 0.34],
      ["255,150,210", 200, -120, -90, -150, 0.3], ["120,60,220", 340, 20, 70, -300, 0.32],
      ["255,190,120", 150, 170, 80, -190, 0.16], ["255,95,176", 220, -40, -140, -240, 0.26]
    ];
    (S.mobile ? defs.slice(0, 4) : defs).forEach((d) => {
      const s = S.glowSprite(d[0], d[1], d[5] * (S.mobile ? 0.75 : 1)); s.position.set(d[2], d[3], d[4]);
      s.userData.spin = rand(-0.03, 0.03); S.nebula.add(s);
    });
    S.scene.add(S.nebula);
    S.addUpdater((dt, t) => S.nebula.children.forEach((s, i) => {
      s.material.rotation += s.userData.spin * dt; s.material.opacity = Math.max(0.1, s.material.opacity + Math.sin(t * 0.3 + i) * 0.0008);
    }));
  }

  function buildSpiral() {
    const n = S.mobile ? 3200 : 7000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3),
      sz = new Float32Array(n), ph = new Float32Array(n), arms = 4;
    const core = new THREE.Color(0xffe0a0), mid = new THREE.Color(0xff5fb0), out = new THREE.Color(0x7a3cff), c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const rr = Math.pow(Math.random(), 1.7) * 110, arm = (i % arms) * (TAU / arms);
      const a = arm + rr * 0.07 + rand(-0.35, 0.35) * (0.4 + rr / 110);
      pos.set([Math.cos(a) * rr, rand(-1, 1) * (3 + (110 - rr) * 0.05), Math.sin(a) * rr], i * 3);
      const k = rr / 110; c.copy(core).lerp(mid, Math.min(1, k * 2.2)).lerp(out, Math.max(0, k * 1.6 - 0.5));
      col.set([c.r, c.g, c.b], i * 3); sz[i] = rand(1.8, 5.2); ph[i] = rand(0, 100);
    }
    S.spiral = S.makePoints(pos, col, sz, ph, 1.4);
    S.spiral.position.set(0, -26, -230); S.spiral.rotation.x = 0.95; S.spiral.rotation.z = 0.25;
    S.scene.add(S.spiral);
    S.addUpdater((dt) => (S.spiral.rotation.y += dt * 0.03));
  }

  function planetTex(base, bands, glow) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 256; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 256); base.forEach((s) => g.addColorStop(s[0], s[1]));
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < bands; i++) {
      const y = rand(0, 256), h = rand(4, 22); x.globalAlpha = rand(0.08, 0.28);
      x.fillStyle = Math.random() < 0.5 ? "#ffffff" : glow; x.beginPath(); x.moveTo(0, y);
      for (let px = 0; px <= 512; px += 32) x.lineTo(px, y + Math.sin(px * 0.03 + i) * rand(2, 7));
      x.lineTo(512, y + h); x.lineTo(0, y + h); x.closePath(); x.fill();
    }
    x.globalAlpha = 0.12; for (let i = 0; i < 90; i++) { x.fillStyle = "#fff"; x.beginPath(); x.arc(rand(0, 512), rand(0, 256), rand(1, 7), 0, TAU); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  function moonTex() {
    const c = document.createElement("canvas"); c.width = 512; c.height = 256; const x = c.getContext("2d");
    const g = x.createLinearGradient(0, 0, 512, 256); g.addColorStop(0, "#fff6e0"); g.addColorStop(1, "#f6d9ea");
    x.fillStyle = g; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 60; i++) {
      const cx = rand(0, 512), cy = rand(20, 236), r = rand(5, 28), gg = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      gg.addColorStop(0, "rgba(180,140,170,.45)"); gg.addColorStop(0.8, "rgba(210,180,205,.2)"); gg.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gg; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  function buildPlanets() {
    const G = S.groups.planets, seg = S.mobile ? 28 : 48; S.planets = [];
    const defs = [
      { n: "pink", r: 1.05, p: [-3.3, 2.8, -4], t: planetTex([[0, "#ff9ac8"], [0.5, "#ff5fb0"], [1, "#b8368a"]], 16, "#ffd0ea"), glow: "255,95,176", ring: false },
      { n: "ringed", r: 1.5, p: [3.4, -0.6, -9], t: planetTex([[0, "#d2b3ff"], [0.5, "#9b5cff"], [1, "#4a2a9a"]], 20, "#ffe9b8"), glow: "155,92,255", ring: true },
      { n: "gold", r: 0.7, p: [1.6, 3.6, -15], t: planetTex([[0, "#fff1c9"], [0.5, "#ffd98a"], [1, "#e8934a"]], 14, "#fff"), glow: "255,200,110", ring: false },
      { n: "rose", r: 1.2, p: [-4.2, -3.2, -14], t: planetTex([[0, "#ffd1e0"], [0.5, "#f7b6c8"], [1, "#a85a9c"]], 12, "#ffffff"), glow: "255,170,210", ring: false }
    ];
    defs.forEach((d) => {
      const grp = new THREE.Group(); grp.position.set(d.p[0], d.p[1], d.p[2]);
      const m = new THREE.Mesh(new THREE.SphereGeometry(d.r, seg, seg),
        new THREE.MeshStandardMaterial({ map: d.t, emissiveMap: d.t, emissive: 0xffffff, emissiveIntensity: 0.28, roughness: 0.75, metalness: 0.05 }));
      grp.add(m);
      const gl = S.glowSprite(d.glow, d.r * 4.2, 0.4); grp.add(gl);
      if (d.ring) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(d.r * 1.35, d.r * 2.1, 64),
          new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        ring.rotation.x = 1.15; ring.rotation.y = 0.25; grp.add(ring);
      }
      grp.userData = { baseX: d.p[0], spin: rand(0.12, 0.3), boost: 0, base: d.r, onTap: () => S.pop(grp, 1.25) };
      grp.userData.mesh = m; G.add(grp); S.planets.push(grp); S.tapTargets.push(grp);
    });
    // moon
    const moon = new THREE.Group(); moon.position.set(-2.4, -0.2, -1.5);
    const mm = new THREE.Mesh(new THREE.SphereGeometry(0.85, seg, seg),
      new THREE.MeshStandardMaterial({ map: moonTex(), emissive: 0xffe6c8, emissiveMap: moonTex(), emissiveIntensity: 0.45, roughness: 0.95 }));
    moon.add(mm); const mg = S.glowSprite("255,225,200", 5.6, 0.4); moon.add(mg);
    moon.userData = { baseX: -2.4, spin: 0.1, base: 0.85, mesh: mm, glow: mg, onTap: () => { S.pop(moon, 1.3); } };
    G.add(moon); S.moon = moon; S.planets.push(moon); S.tapTargets.push(moon);

    S.addUpdater((dt, t) => S.planets.forEach((p, i) => {
      const u = p.userData; u.boost *= 0.95;
      u.mesh.rotation.y += (u.spin + u.boost) * dt; p.position.y += Math.sin(t * 0.6 + i * 1.7) * 0.0025;
    }));
  }

  S.pop = function (obj, k) {
    const b = obj.userData.base || 1; obj.userData.boost = 3;
    gsap.fromTo(obj.scale, { x: 1, y: 1, z: 1 }, { x: k, y: k, z: k, duration: 0.25, yoyo: true, repeat: 1, ease: "power2.out" });
    if (SW.Audio) SW.Audio.chime(3);
  };

  function buildHearts() {
    const G = S.groups.planets, n = S.mobile ? 9 : 14;
    const geo = new THREE.ExtrudeGeometry(S.heartShape(), { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 });
    geo.center(); S.hearts = [];
    for (let i = 0; i < n; i++) {
      const col = [0xff5fb0, 0xff8cc8, 0xc39bff, 0xffb3dc, 0xffd98a][i % 5];
      const h = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.25 }));
      const s = rand(0.28, 0.6); h.scale.set(s, s, s);
      h.position.set(rand(-4.2, 4.2), rand(-4, 4), rand(-10, 3));
      h.userData = { baseX: h.position.x, base: s, ph: rand(0, TAU), sp: rand(0.4, 1), spin: rand(0.3, 1.1), boost: 0, mesh: h, onTap: () => S.popHeart(h) };
      G.add(h); S.hearts.push(h); S.tapTargets.push(h);
    }
    S.layouts.push(() => {
      const kx = clamp(S.aspect / 1.15, 0.5, 1);
      S.planets.concat(S.hearts).forEach((o) => { o.position.x = o.userData.baseX * kx; });
    });
    S.addUpdater((dt, t) => S.hearts.forEach((h) => {
      const u = h.userData; h.rotation.y += (u.spin + u.boost) * dt; u.boost *= 0.95;
      h.position.y += Math.sin(t * u.sp + u.ph) * 0.004; h.rotation.z = Math.sin(t * 0.7 + u.ph) * 0.25;
    }));
  }
  S.popHeart = function (h) {
    const u = h.userData; u.boost = 6;
    gsap.fromTo(h.scale, { x: u.base, y: u.base, z: u.base }, { x: u.base * 1.7, y: u.base * 1.7, z: u.base * 1.7, duration: 0.2, yoyo: true, repeat: 1 });
    const p = S.worldToScreen(h.position.clone().applyMatrix4(h.parent.matrixWorld));
    if (SW.FX) SW.FX.sparkle(p.x, p.y); if (SW.Audio) SW.Audio.chime(2);
  };

  /* ---------------- tap (called from main.js) ---------------- */
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2();
  S.tap = function (cx, cy) {
    v2.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
    ray.setFromCamera(v2, S.camera);
    const live = S.tapTargets.filter((o) => { let p = o; while (p) { if (p.visible === false) return false; p = p.parent; } return true; });
    const hits = ray.intersectObjects(live, true);
    for (const h of hits) {
      let o = h.object; while (o && !(o.userData && o.userData.onTap)) o = o.parent;
      if (o) { o.userData.onTap(h); return true; }
    }
    return false;
  };

  /* ---------------- camera stages ---------------- */
  S.poses = {}; // filled by scene2/scene3: name -> () => {pos:Vector3, look:Vector3}
  S.applyPose = function () {
    if (!S.poses[S.stage]) return;
    const p = S.poses[S.stage](); S.camPos.copy(p.pos); S.camTarget.copy(p.look);
  };

  S.setVisible = function (names) {
    Object.keys(S.groups).forEach((k) => (S.groups[k].visible = names.indexOf(k) >= 0));
  };

  // fly to a stage. show = groups visible after flight. keep = also visible during flight.
  S.go = function (name, show, dur, ease) {
    S.stage = name; const p = S.poses[name](); S.stageShow = show;
    const cur = Object.keys(S.groups).filter((k) => S.groups[k].visible);
    S.setVisible(cur.concat(show));
    gsap.killTweensOf(S.camPos); gsap.killTweensOf(S.camTarget);
    const d = dur == null ? 2.4 : dur, e = ease || "power3.inOut";
    gsap.to(S.camPos, { x: p.pos.x, y: p.pos.y, z: p.pos.z, duration: d, ease: e });
    return new Promise((res) => {
      gsap.to(S.camTarget, { x: p.look.x, y: p.look.y, z: p.look.z, duration: d, ease: e, onComplete: () => { S.setVisible(show); res(); } });
    });
  };

  /* ---------------- loop ---------------- */
  S.loop = function (now) {
    requestAnimationFrame(S.loop);
    if (document.hidden) return;
    let dt = (now - S.clockLast) / 1000; S.clockLast = now; if (!(dt > 0) || dt > 0.1) dt = 0.016;
    S.time += dt;
    // smooth pointer parallax
    S.ptr.sx += (S.ptr.x - S.ptr.sx) * Math.min(1, dt * 3); S.ptr.sy += (S.ptr.y - S.ptr.sy) * Math.min(1, dt * 3);
    const px = S.ptr.sx * (S.parallax == null ? 0.7 : S.parallax), py = S.ptr.sy * (S.parallax == null ? 0.5 : S.parallax) * 0.7;
    S.camera.position.set(S.camPos.x + px, S.camPos.y + py, S.camPos.z);
    S.camera.lookAt(S.camTarget.x - px * 0.3, S.camTarget.y - py * 0.3, S.camTarget.z);
    for (let i = 0; i < S.updaters.length; i++) {
      try { S.updaters[i](dt, S.time); } catch (e) { console.error("updater removed:", e); if (window.SWerr) window.SWerr("updater: " + e.message); S.updaters.splice(i--, 1); }
    }
    S.renderer.render(S.scene, S.camera);
  };
})();
