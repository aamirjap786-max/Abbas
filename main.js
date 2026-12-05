/* ============================================================
   MAIN — story controller: chapters, transitions, UI interactions.
   ============================================================ */
(function () {
  const SW = window.SW, C = SW.CONFIG, $ = (id) => document.getElementById(id);
  const ORDER = ["intro", "home", "story", "galaxy", "gallery", "globe", "helix", "reasons", "cake", "stars", "rockets", "fireworks", "letter", "promise", "final", "journey", "sky", "gift", "party", "eternal"];
  let S, FX, AU, current = -1, busy = false, typeTimer = null, autoTimer = null;

  let typeFast = false;
  const typeInto = (el, text, speed, done, onTick) => {
    clearInterval(typeTimer); el.textContent = ""; el.classList.add("caret"); let i = 0;
    typeTimer = setInterval(() => {
      i = Math.min(text.length, i + (typeFast ? 8 : 1)); el.textContent = text.slice(0, i); if (onTick) onTick();
      if (i >= text.length) { clearInterval(typeTimer); el.classList.remove("caret"); if (done) done(); }
    }, speed);
  };
  const revealBtn = (b) => { if (!b.classList.contains("hidden")) return; b.classList.remove("hidden"); gsap.fromTo(b, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8 }); };
  const stageEl = (n) => $("s-" + n);

  /* ---------------- error banner (helps debugging on phones) ---------------- */
  window.SWerr = function (msg) {
    let d = document.getElementById("swerr");
    if (!d) { d = document.createElement("div"); d.id = "swerr"; d.style.cssText = "position:fixed;left:8px;right:8px;bottom:4px;z-index:999;font:11px monospace;color:#ffb3b3;background:rgba(40,0,10,.85);padding:6px 8px;border-radius:8px;pointer-events:none;max-height:30vh;overflow:hidden"; document.body.appendChild(d); }
    d.textContent = "⚠ " + msg;
  };
  window.addEventListener("error", (e) => window.SWerr(e.message + " (" + (e.filename || "").split("/").pop() + ":" + e.lineno + ")"));
  window.addEventListener("unhandledrejection", (e) => window.SWerr(String(e.reason && e.reason.message || e.reason)));

  /* ---------------- boot ---------------- */
  function boot() {
    // load web fonts BEFORE building any canvas text textures
    const fonts = ["900 40px 'Cinzel Decorative'", "40px 'Great Vibes'", "700 40px 'Caveat'", "500 40px 'Quicksand'", "700 40px 'Cinzel'"];
    const fl = document.fonts ? Promise.all(fonts.map((f) => document.fonts.load(f, "HAPPY BIRTHDAY SWASTIKA").catch(() => 0))) : Promise.resolve();
    Promise.race([fl, new Promise((r) => setTimeout(r, 3500))]).then(start);
  }
  function start() {
    if (!window.THREE || !window.gsap) {
      document.querySelector("#loader p").textContent = "Please connect to the internet and reload ♥"; return;
    }
    try {
      FX = SW.FX; AU = SW.Audio; FX.init($("fx"));
      S = SW.Scene; S.init($("gl")); S.initScene2(); S.initScene3();
    } catch (e) {
      console.error(e); document.querySelector("#loader p").textContent = "Your browser can't show 3D here — try Chrome ♥"; return;
    }
    try { if (SW.Extra) SW.Extra.init({ S, FX, AU, C, $, gsap, revealBtn, typeInto, ORDER, current: () => current }); } catch (e) { console.error("extra pages", e); if (window.SWerr) window.SWerr("extra: " + e.message); }
    // texts
    $("introLine").textContent = ""; $("homeSub").textContent = C.homeSub; $("finalMsg").textContent = "";
    $("letterTitle").textContent = ""; $("letterBody").textContent = ""; $("letterSign").textContent = "";
    $("finalName").innerHTML = C.name.split("").map((l) => "<span>" + l + "</span>").join("");
    // dots
    $("dots").innerHTML = ORDER.map(() => "<i></i>").join("");
    buildTimeline(); bindUI(); bindGallery(); bindCake(); bindLetter(); bindReasons(); bindPointer();
    $("rkAgain").onclick = launchWords;
    if (S.globe) S.globe.onPick = lbOpen; if (S.helix) S.helix.onPick = lbOpen;
    $("storySkip").onclick = () => { storyTok++; gsap.killTweensOf($("storyLine")); gsap.to($("storyLine"), { opacity: 0, duration: 0.3 }); $("storySkip").classList.add("hidden"); revealBtn($("storyNext")); };

    S.poses.letter = S.poses.galaxy; S.poses.fireworks = S.poses.galaxy;
    S.poses.story = () => S.frame(0, -6, 0, 14, 0.5); S.poses.reasons = () => S.frame(-5, -8, 2, 13, 0.5);
    S.poses.rockets = () => S.frame(0, -3, 0, 10, 0.5);
    S.poses.stars = () => S.frame(0, -3, 0, 10.5, 0.5); S.poses.promise = () => S.frame(5, -8, 3, 15, 0.5);
    S.stage = "intro"; S.applyPose(); S.setVisible(["env"]);
    S.onEnvelopeTap = openEnvelope;

    setTimeout(() => {
      gsap.to($("loader"), { opacity: 0, duration: 0.9, onComplete: () => ($("loader").style.display = "none") });
      enter(0);
    }, 400);
  }

  /* ---------------- stage orchestration ---------------- */
  function showDom(name) {
    const el = stageEl(name); gsap.killTweensOf(el); el.classList.add("active");
    gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.9, ease: "power2.out" });
    const kids = el.querySelectorAll(".panel-top > *, .panel-bottom > *, .home-top > *, .home-bottom > *, .gal-controls, .gal-tools, .cake-actions > *, .intro-text > *");
    gsap.fromTo(kids, { y: 22, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.12, delay: 0.25, ease: "power3.out", clearProps: "transform" });
  }
  function hideDom(name) {
    const el = stageEl(name); gsap.killTweensOf(el);
    gsap.to(el, { opacity: 0, duration: 0.5, onComplete: () => el.classList.remove("active") });
  }
  function updateDots(i) { [...$("dots").children].forEach((d, k) => { d.className = k === i ? "on" : k < i ? "done" : ""; }); }

  function ambient(cfg, auto) { FX.setAmbient(cfg); if (auto) FX.setAuto(true, auto.rate, auto.pal); else FX.setAuto(false); }

  function enter(i) {
    const prev = current; current = i; const name = ORDER[i]; updateDots(i); try { if (AU && AU.setSongFor) AU.setSongFor(i); } catch (e) {}
    try { if (AU.setSongFor) AU.setSongFor(i); } catch (e) {}
    if (SW.Extra && SW.Extra.onStage) SW.Extra.onStage(i, name);
    if (prev >= 0) { hideDom(ORDER[prev]); leave(ORDER[prev]); }
    const fly = (n, show, dur, from) => {
      S.stage = n; S.parallax = 0.7; const p = S.poses[n]();
      S.setVisible(show);
      if (from) { S.camPos.set(p.pos.x + from.x, p.pos.y + from.y, p.pos.z + from.z); S.camTarget.copy(p.look); }
      gsap.to(S.camPos, { x: p.pos.x, y: p.pos.y, z: p.pos.z, duration: dur, ease: "power3.inOut" });
      gsap.to(S.camTarget, { x: p.look.x, y: p.look.y, z: p.look.z, duration: dur, ease: "power3.inOut" });
    };
    switch (name) {
      case "intro":
        S.envelope.reset(); S.stage = "intro"; S.applyPose(); S.setVisible(["env"]); ambient({ hearts: 4 });
        FX.clearFireworks(); $("openBtn").disabled = false; showDom("intro");
        gsap.set($("openBtn"), { opacity: 0 });
        typeInto($("introLine"), C.introLine, 55, () => gsap.to($("openBtn"), { opacity: 1, duration: 1 }));
        break;
      case "home":
        fly("home", ["home"], 2.6, { x: 0, y: 0.5, z: 7 }); ambient({ hearts: 9, petals: 12, butterflies: 6 }, { rate: S.mobile ? 0.22 : 0.32, pal: "mix" });
        showDom("home");
        { const sc = S.title.grp.userData.sc || 1;
          gsap.fromTo(S.title.grp.scale, { x: 0.6 * sc, y: 0.6 * sc, z: 0.6 * sc }, { x: sc, y: sc, z: sc, duration: 2, ease: "elastic.out(1,0.55)", delay: 0.6 });
          gsap.fromTo(S.castle.position, { y: S.castle.userData.y0 - 4 }, { y: S.castle.userData.y0, duration: 2.4, ease: "power3.out", delay: 0.2 });
          gsap.fromTo(S.dome.position, { y: S.dome.userData.y0 - 5 }, { y: S.dome.userData.y0, duration: 2, ease: "back.out(1.4)", delay: 0.5 }); }
        break;
      case "story":
        fly("story", [], 3, { x: 0, y: 0, z: 8 }); S.parallax = 0.6;
        ambient({ hearts: 10, petals: 8, butterflies: 4 }, { rate: 0.12, pal: "pink" }); showDom("story");
        $("storyNext").classList.add("hidden"); $("storySkip").classList.remove("hidden"); playStory();
        break;
      case "galaxy":
        fly("galaxy", ["planets"], 2.8, { x: 0, y: 0, z: 9 }); S.parallax = 1.1;
        ambient({ hearts: 6, butterflies: 4, petals: 4 }); showDom("galaxy");
        break;
      case "gallery":
        S.parallax = 0.5; S.go("gallery", ["gallery"], 3.0); ambient({ petals: 8, hearts: 5, butterflies: 3 });
        showDom("gallery"); S.gallery.onChange = galChange; galChange(S.gallery.index); startAuto(true);
        break;
      case "globe":
        S.spinTarget = S.globe; fly("globe", ["globe"], 3, { x: 0, y: -25, z: 5 }); S.parallax = 0.35;
        ambient({ hearts: 6, petals: 6, butterflies: 3 }); showDom("globe");
        break;
      case "helix":
        S.spinTarget = S.helix; fly("helix", ["helix"], 3, { x: 0, y: 25, z: 5 }); S.parallax = 0.35;
        ambient({ hearts: 6, petals: 6, butterflies: 3 }); showDom("helix");
        break;
      case "reasons":
        fly("reasons", [], 2.6, { x: 6, y: 0, z: 0 }); S.parallax = 0.5; ambient({ hearts: 12, petals: 10, butterflies: 3 }, { rate: 0.1, pal: "pink" });
        showDom("reasons"); startReasons();
        break;
      case "cake":
        startAuto(false); S.cake.relight(); S.parallax = 0.4; S.go("cake", ["cake"], 2.8);
        ambient({ hearts: 5, petals: 4 }); showDom("cake");
        $("wishBtn").disabled = false; $("blowBtn").disabled = true; $("cakeNext").classList.add("hidden");
        $("cakeHint").textContent = "Close your eyes… and wish with all your heart";
        break;
      case "stars":
        fly("stars", ["planets"], 2.6, { x: 0, y: 3, z: 3 }); S.parallax = 1.0; ambient({ hearts: 4, petals: 3 });
        showDom("stars"); startStars();
        break;
      case "rockets":
        S.spinTarget = null; fly("rockets", [], 2.4, { x: 0, y: 0, z: 4 }); S.parallax = 0.5; ambient({ hearts: 4, petals: 4 });
        showDom("rockets"); gsap.delayedCall(1.4, launchWords);
        break;
      case "fireworks":
        S.stage = "fireworks"; fly("fireworks", ["planets"], 2.4, { x: 0, y: -2, z: 4 }); S.parallax = 0.9;
        ambient({ balloons: 7, petals: 14, hearts: 6 }, { rate: 1.3, pal: "mix" }); FX.confettiRain(90); showDom("fireworks");
        break;
      case "letter":
        fly("letter", [], 2.2); ambient({ hearts: 7, petals: 8, butterflies: 3 }, { rate: 0.18, pal: "pink" });
        resetLetter(); showDom("letter");
        gsap.fromTo($("env"), { y: 60, opacity: 0, scale: 0.85 }, { y: 0, opacity: 1, scale: 1, duration: 1.2, ease: "back.out(1.5)", delay: 0.3 });
        break;
      case "promise":
        fly("promise", [], 2.8, { x: -6, y: 0, z: 4 }); S.parallax = 0.5;
        ambient({ hearts: 10, petals: 8, butterflies: 5 }, { rate: 0.14, pal: "gold" }); showDom("promise"); playPromise();
        break;
      case "final":
        S.stage = "final"; fly("final", ["final"], 3.4, { x: 0, y: 1, z: 10 }); S.parallax = 0.7;
        ambient({ hearts: 12, petals: 14, butterflies: 7 }, { rate: 1.1, pal: "gold" }); showFinal();
        break;
      default: // pages 16-20 live in js/extra.js
        if (SW.Extra && SW.Extra.has(name)) {
          try { SW.Extra.enter(name); } catch (e) { console.error(name, e); if (window.SWerr) window.SWerr("page " + name + ": " + e.message); }
          showDom(name);
        } else if (window.SWerr) window.SWerr("Pages 16-20 files missing: add js/extra.js, js/config-extra.js and css/extra.css, then reload");
        break;
    }
  }
  function next() { if (busy || current >= ORDER.length - 1) return; enter(current + 1); }

  /* ---------------- intro: envelope ---------------- */
  function openEnvelope() {
    if (busy || current !== 0) return; busy = true; $("openBtn").disabled = true;
    AU.start(); $("music").classList.remove("hidden"); $("dots").classList.remove("hidden");
    gsap.to($("s-intro"), { opacity: 0, duration: 0.7 });
    S.envelope.open().then(() => { busy = false; S.envelope.root.parent.visible = false; enter(1); });
    FX.setAmbient({ hearts: 10, petals: 8 });
    setTimeout(() => { FX.rocket(innerWidth * 0.5, innerHeight * 0.3, "gold"); FX.rocket(innerWidth * 0.25, innerHeight * 0.35, "pink"); FX.rocket(innerWidth * 0.75, innerHeight * 0.35, "purple"); }, 1500);
    setTimeout(() => AU.chime(4), 1100);
  }

  /* ---------------- gallery ---------------- */
  function galChange(i) {
    const cap = $("galCaption"), P = C.photos[i];
    gsap.to(cap, { opacity: 0, y: 8, duration: 0.18, onComplete: () => { cap.textContent = P.caption; gsap.to(cap, { opacity: 1, y: 0, duration: 0.4 }); } });
    if (!$("lightbox").classList.contains("hidden")) lbShow(i);
  }
  function startAuto(on) {
    clearInterval(autoTimer); autoTimer = null;
    if (on) { autoTimer = setInterval(() => S.gallery.next(), 3400); $("galAuto").textContent = "❚❚ Auto"; }
    else $("galAuto").textContent = "▶ Auto";
  }
  function bindGallery() {
    const G = () => S.gallery;
    $("galPrev").onclick = () => { startAuto(false); G().prev(); };
    $("galNext").onclick = () => { startAuto(false); G().next(); };
    $("galAuto").onclick = () => startAuto(!autoTimer);
    $("galEnlarge").onclick = () => lbOpen(G().index);
    setTimeout(() => { S.gallery.onEnlarge = lbOpen; }, 0);
    gsap.set($("timeline"), { yPercent: 100 });
    $("galTimeline").onclick = () => {
      startAuto(false); const d = $("timeline"); d.style.visibility = "visible";
      gsap.to(d, { yPercent: 0, duration: 0.7, ease: "power3.out" });
      gsap.to(d.querySelectorAll(".tl-item"), { opacity: 1, x: 0, duration: 0.6, stagger: 0.18, delay: 0.35 });
    };
    $("tlClose").onclick = () => { const d = $("timeline"); gsap.to(d, { yPercent: 100, duration: 0.5, ease: "power2.in", onComplete: () => { d.style.visibility = "hidden"; gsap.set(d.querySelectorAll(".tl-item"), { opacity: 0, x: -14 }); } }); };
    // lightbox
    $("lbClose").onclick = lbClose; $("lbPrev").onclick = () => G().prev(); $("lbNext").onclick = () => G().next();
    $("lightbox").addEventListener("click", (e) => { if (e.target === $("lightbox")) lbClose(); });
  }
  function buildTimeline() {
    $("tlList").innerHTML = C.timeline.map((t) => `<div class="tl-item"><div class="tl-when">${t.when}</div><div class="tl-title">${t.title}</div><div class="tl-text">${t.text}</div></div>`).join("");
  }
  function lbShow(i) {
    const img = $("lbImg"), P = C.photos[i]; img.onerror = () => { img.onerror = null; img.src = S.photoCanvas[i].toDataURL("image/jpeg", 0.85); };
    img.src = P.src; $("lbCap").textContent = P.caption;
  }
  function lbOpen(i) {
    startAuto(false); const lb = $("lightbox"); lb.classList.remove("hidden"); lbShow(i);
    gsap.fromTo(lb, { opacity: 0 }, { opacity: 1, duration: 0.35 }); gsap.fromTo(lb.querySelector("figure"), { scale: 0.85 }, { scale: 1, duration: 0.5, ease: "back.out(1.6)" });
    if (S.gallery.index !== i) S.gallery.setIndex(i);
  }
  function lbClose() { gsap.to($("lightbox"), { opacity: 0, duration: 0.25, onComplete: () => $("lightbox").classList.add("hidden") }); }

  /* ---------------- cake ---------------- */
  function bindCake() {
    $("wishBtn").onclick = () => {
      S.cake.wish(); $("wishBtn").disabled = true; $("blowBtn").disabled = false; AU.chime(4);
      $("cakeHint").textContent = "Wish made… now blow the candles ✨";
      const p = S.worldToScreen(new THREE.Vector3(100, 2.6, 0));
      for (let i = 0; i < 6; i++) setTimeout(() => FX.sparkle(p.x + (Math.random() - 0.5) * 120, p.y - i * 22), i * 120);
      FX.setAmbient({ hearts: 12, petals: 6 });
    };
    $("blowBtn").onclick = () => {
      $("blowBtn").disabled = true; const pts = S.cake.blow(); AU.chime(4);
      pts.forEach((p, i) => setTimeout(() => FX.smokePuff(p.x, p.y, 5), i * 40));
      setTimeout(() => {
        FX.confettiBurst(innerWidth / 2, innerHeight * 0.62, 190); FX.confettiBurst(innerWidth * 0.2, innerHeight * 0.7, 80); FX.confettiBurst(innerWidth * 0.8, innerHeight * 0.7, 80);
        FX.rocket(innerWidth * 0.3, innerHeight * 0.22, "gold"); FX.rocket(innerWidth * 0.7, innerHeight * 0.25, "pink");
        if (AU.swell) AU.swell();
      }, 350);
      $("cakeHint").textContent = "Happy Birthday, Swastika! 🎂";
      setTimeout(() => { const b = $("cakeNext"); b.classList.remove("hidden"); gsap.fromTo(b, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8 }); }, 1800);
      FX.setAmbient({ hearts: 10, petals: 14, balloons: 4 });
    };
  }

  /* ---------------- letter ---------------- */
  let letterOpen = false;
  function resetLetter() {
    letterOpen = false; typeFast = false; clearInterval(typeTimer); const env = $("env"); env.classList.remove("open");
    gsap.set(["#flap"], { rotationX: 0, opacity: 1, transformOrigin: "top", zIndex: 5 }); gsap.set("#seal", { opacity: 1, scale: 1 });
    gsap.set("#paper", { clearProps: "all" }); gsap.set(env, { clearProps: "transform" });
    $("letterTitle").textContent = $("letterBody").textContent = $("letterSign").textContent = "";
    $("letterHint").style.opacity = 1; $("letterNext").classList.add("hidden");
  }
  function bindLetter() {
    $("paper").addEventListener("click", () => { typeFast = true; });
    $("env").addEventListener("click", () => {
      if (letterOpen) return; letterOpen = true; const env = $("env"); env.classList.add("open"); AU.chime(3);
      $("letterHint").style.opacity = 0;
      const H = innerHeight, ph = Math.min(H * 0.6, 470), eh = env.offsetHeight;
      const tl = gsap.timeline();
      tl.to("#seal", { scale: 0, opacity: 0, duration: 0.35 })
        .to("#flap", { rotationX: 180, duration: 0.8, ease: "power2.inOut" }, 0.2)
        .set("#flap", { zIndex: 1 }, 0.6)
        .to(env, { y: ph * 0.3, duration: 0.9, ease: "power2.inOut" }, 0.5)
        .to("#paper", { height: ph, top: -(ph - eh * 0.55), left: "2%", right: "2%", duration: 1.1, ease: "power3.out" }, 0.9)
        .add(() => {
          FX.setAuto(true, 0.25, "pink");
          typeInto($("letterTitle"), C.letterTitle, 55, () =>
            typeInto($("letterBody"), C.letterBody, 34, () =>
              typeInto($("letterSign"), C.letterSign, 60, () => {
                const b = $("letterNext"); b.classList.remove("hidden"); gsap.fromTo(b, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8 });
              }), () => { const pi = document.querySelector(".paper-inner"); pi.scrollTop = pi.scrollHeight; }));
        }, 1.9);
    });
  }

  /* ---------------- final ---------------- */
  function showFinal() {
    showDomFinal(); S.final.intro(); if (AU.swell) AU.swell();
    [0, 1, 2, 3, 4].forEach((i) => setTimeout(() => FX.rocket(innerWidth * (0.15 + i * 0.17), innerHeight * (0.18 + (i % 2) * 0.12), "gold"), 700 + i * 380));
    FX.confettiRain(120);
  }
  function showDomFinal() {
    const el = stageEl("final"); el.classList.add("active"); gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 1 });
    gsap.fromTo("#finalName span", { y: 50, opacity: 0, rotationX: -90 }, { y: 0, opacity: 1, rotationX: 0, duration: 1, stagger: 0.09, delay: 1.2, ease: "back.out(2)" });
    gsap.fromTo(".final-btns .chip", { opacity: 0 }, { opacity: 1, duration: 1, delay: 6 });
    typeFast = false; $("finalMsg").textContent = ""; $("finalSub").textContent = ""; setTimeout(() => typeInto($("finalMsg"), C.finalMessage, 55, () => typeInto($("finalSub"), C.finalSub || "", 70)), 3000);
  }

  /* ---------------- story / reasons / stars / promise ---------------- */
  let rocketTok = 0, storyTok = 0, promiseTok = 0, starTimer = null, starGuard = null, caught = 0, rIdx = 0, rBusy = false;

  function leave(name) {
    if (SW.Extra && SW.Extra.has(name)) SW.Extra.leave(name);
    if (name === "story") storyTok++;
    if (name === "promise") promiseTok++;
    if (name === "rockets") { rocketTok++; FX.clearFireworks(); }
    if (name === "stars") { clearInterval(starTimer); clearTimeout(starGuard); $("starField").innerHTML = ""; }
    if (name === "letter") clearInterval(typeTimer);
  }

  function playStory() {
    const tok = ++storyTok, el = $("storyLine"), L = C.storyLines; let i = 0; gsap.set(el, { opacity: 0 });
    const step = () => {
      if (tok !== storyTok) return;
      if (i >= L.length) { gsap.to(el, { opacity: 0, duration: 0.6 }); $("storySkip").classList.add("hidden"); revealBtn($("storyNext")); return; }
      el.textContent = L[i++];
      gsap.fromTo(el, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 1.3, ease: "power2.out" });
      FX.sparkle(innerWidth * (0.25 + Math.random() * 0.5), innerHeight * (0.3 + Math.random() * 0.3));
      gsap.delayedCall(1.3 + 1.6 + el.textContent.length * 0.05, () => {
        if (tok !== storyTok) return;
        gsap.to(el, { opacity: 0, y: -14, duration: 0.9, onComplete: step });
      });
    };
    gsap.delayedCall(1.2, step);
  }

  function showReason() {
    $("rNum").textContent = "Reason " + (rIdx + 1) + " of " + C.reasons.length; $("rText").textContent = C.reasons[rIdx];
    if (rIdx >= C.reasons.length - 1) { $("rCount").textContent = "…and a million more ♥"; revealBtn($("reasonsNext")); }
  }
  function startReasons() {
    rIdx = 0; rBusy = false; gsap.set($("rCard"), { clearProps: "all" }); $("reasonsNext").classList.add("hidden");
    $("rCount").textContent = "Tap the card for the next reason ♥"; showReason();
    gsap.fromTo($("rCard"), { scale: 0.8, opacity: 0, rotationY: -70 }, { scale: 1, opacity: 1, rotationY: 0, duration: 1.1, delay: 0.4, ease: "back.out(1.5)" });
  }
  function bindReasons() {
    $("rCard").addEventListener("click", () => {
      if (rBusy || rIdx >= C.reasons.length - 1) { if (rIdx >= C.reasons.length - 1) { const r = $("rCard").getBoundingClientRect(); FX.sparkle(r.left + r.width / 2, r.top + r.height / 2); AU.chime(2); } return; }
      rBusy = true; AU.chime(2); const card = $("rCard"), r = card.getBoundingClientRect();
      FX.sparkle(r.left + r.width / 2, r.top + r.height / 2);
      gsap.to(card, { x: -innerWidth * 0.7, rotation: -14, opacity: 0, duration: 0.45, ease: "power2.in", onComplete: () => {
        rIdx++; showReason();
        gsap.fromTo(card, { x: innerWidth * 0.7, rotation: 12, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, duration: 0.6, ease: "back.out(1.4)", onComplete: () => (rBusy = false) });
      } });
    });
  }

  function startStars() {
    caught = 0; $("starsNext").classList.add("hidden"); $("wishLine").style.opacity = 0;
    $("starHint").textContent = "Tap the shooting stars to catch your wishes · 0 / " + C.starWishes.length;
    clearInterval(starTimer); clearTimeout(starGuard); $("starField").innerHTML = "";
    gsap.delayedCall(1, spawnStar); starTimer = setInterval(spawnStar, 1400);
    starGuard = setTimeout(() => revealBtn($("starsNext")), 28000);
  }
  function spawnStar() {
    if (ORDER[current] !== "stars" || caught >= C.starWishes.length) return;
    const field = $("starField"), el = document.createElement("div"), W = innerWidth, H = innerHeight;
    el.className = "star"; el.textContent = "✦"; el.style.left = W * (0.4 + Math.random() * 0.55) + "px"; el.style.top = H * (0.14 + Math.random() * 0.1) + "px";
    field.appendChild(el);
    const tw = gsap.to(el, { x: -W * (0.45 + Math.random() * 0.3), y: H * (0.42 + Math.random() * 0.2), duration: S.mobile ? 3.6 : 3.2, ease: "none", onComplete: () => el.remove() });
    el.addEventListener("pointerdown", (e) => {
      e.stopPropagation(); if (el._c) return; el._c = 1; tw.kill();
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      FX.burst(cx, cy, "gold", 0.8); FX.sparkle(cx, cy); AU.chime(4); el.remove(); catchStar();
    });
  }
  function catchStar() {
    caught++; const n = C.starWishes.length, w = $("wishLine");
    $("starHint").textContent = caught >= n ? "All " + n + " wishes are yours ♥" : "Tap the shooting stars to catch your wishes · " + caught + " / " + n;
    w.textContent = C.starWishes[caught - 1]; gsap.killTweensOf(w);
    gsap.fromTo(w, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.8 }); gsap.to(w, { opacity: 0, duration: 0.8, delay: 3.2 });
    if (caught >= n) { FX.confettiBurst(innerWidth / 2, innerHeight * 0.55, 150); revealBtn($("starsNext")); }
  }

  // rockets rise, burst, and the sparks settle into the words
  function launchWords() {
    if (ORDER[current] !== "rockets") return;
    const tok = ++rocketTok, W = innerWidth, H = innerHeight, maxW = Math.min(W * 0.9, 760);
    const rows = [["HAPPY", 0.26, "tgold", "gold"], ["BIRTHDAY", 0.4, "twhite", "mix"], ["SWASTIKA", 0.55, "trose", "pink"]];
    FX.clearFireworks(); $("rocketsNext").classList.add("hidden"); $("rkHint").textContent = "Watch the rockets write in the sky ✦";
    rows.forEach((r, i) => gsap.delayedCall(0.4 + i * 2.7, () => {
      if (tok !== rocketTok || ORDER[current] !== "rockets") return;
      const x = W / 2, y = H * r[1];
      FX.rocket(x, y, r[3], (bx, by) => {
        FX.burst(bx, by, r[3], 1.1);
        FX.textBurst(r[0], x, y, maxW, { palette: r[2], ref: "SWASTIKA", maxSize: W > 700 ? 130 : 100, hold: 4.2 + (2 - i) * 2.7 });
        AU.chime(4);
      }, true);
    }));
    gsap.delayedCall(0.4 + 3 * 2.7 + 1.2, () => {
      if (tok !== rocketTok) return;
      [0.2, 0.5, 0.8].forEach((f, k) => gsap.delayedCall(k * 0.25, () => FX.rocket(W * f, H * (0.14 + k * 0.04))));
      FX.confettiBurst(W / 2, H * 0.62, 160); $("rkHint").textContent = "Happy Birthday, Swastika ♥"; revealBtn($("rocketsNext"));
    });
  }

  function playPromise() {
    const tok = ++promiseTok, path = $("hPath"), el = $("promiseLine"), L = C.promises; let i = 0;
    const len = path.getTotalLength ? path.getTotalLength() : 600;
    path.style.strokeDasharray = len; path.style.strokeDashoffset = len; path.style.fill = "rgba(255,95,176,0)";
    $("hSvg").classList.remove("heart-beat"); el.textContent = ""; gsap.set(el, { opacity: 0 }); $("promiseNext").classList.add("hidden");
    gsap.to(path, { strokeDashoffset: 0, duration: 3.2, ease: "power1.inOut" });
    gsap.to(path, { fill: "rgba(255,95,176,0.35)", duration: 1.6, delay: 3, onStart: () => $("hSvg").classList.add("heart-beat") });
    const step = () => {
      if (tok !== promiseTok) return;
      if (i >= L.length) { revealBtn($("promiseNext")); return; }
      el.textContent = L[i++]; gsap.fromTo(el, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1 });
      FX.sparkle(innerWidth / 2, innerHeight * 0.36);
      gsap.delayedCall(3.6, () => { if (tok !== promiseTok) return; if (i < L.length) gsap.to(el, { opacity: 0, duration: 0.6, onComplete: step }); else step(); });
    };
    gsap.delayedCall(2.6, step);
  }

  /* ---------------- generic UI + pointer ---------------- */
  function bindUI() {
    $("openBtn").onclick = openEnvelope;
    document.querySelectorAll("[data-next]").forEach((b) => b.addEventListener("click", next));
    $("musicBtn").onclick = () => AU.toggle();
    $("vol").oninput = (e) => AU.setVolume(parseFloat(e.target.value));
    $("replayBtn").onclick = () => { FX.clearFireworks(); S.groups.env.visible = true; gsap.set(S.envelope.root.scale, { x: 1, y: 1, z: 1 }); enter(0); };
    $("burstBtn").onclick = () => { for (let i = 0; i < 4; i++) setTimeout(() => FX.rocket(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.15 + Math.random() * 0.3)), i * 160); AU.chime(4); };
  }

  function bindPointer() {
    let down = null, last = 0, lastX = 0;
    const onUI = (t) => t.closest && t.closest("button,input,.drawer,#lightbox,#music,.env,.rcard,.star");
    window.addEventListener("pointermove", (e) => {
      S.ptr.x = (e.clientX / innerWidth - 0.5) * 2; S.ptr.y = -(e.clientY / innerHeight - 0.5) * 2;
      if (down && ORDER[current] === "fireworks" && performance.now() - last > 70) { last = performance.now(); FX.sparkle(e.clientX, e.clientY); }
      if (down && (ORDER[current] === "globe" || ORDER[current] === "helix") && S.spinAdd) S.spinAdd(e.clientX - lastX);
      lastX = e.clientX;
    });
    window.addEventListener("pointerdown", (e) => {
      if (onUI(e.target)) { down = null; return; }
      down = { x: e.clientX, y: e.clientY, t: performance.now() }; lastX = e.clientX;
      if (ORDER[current] === "rockets") { FX.rocket(e.clientX, e.clientY); AU.chime(2); }
      if (ORDER[current] === "fireworks") { FX.burst(e.clientX, e.clientY, ["pink", "purple", "gold", "mix"][(Math.random() * 4) | 0], 0.85); AU.chime(2); }
    });
    window.addEventListener("pointerup", (e) => {
      if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y, moved = Math.hypot(dx, dy); const d = down; down = null;
      const name = ORDER[current];
      if (name === "gallery" && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) { startAuto(false); dx < 0 ? S.gallery.next() : S.gallery.prev(); return; }
      if (moved < 12 && performance.now() - d.t < 600) {
        const hit = S.tap(e.clientX, e.clientY);
        if (!hit && (name === "home" || name === "galaxy" || name === "final")) { FX.sparkle(e.clientX, e.clientY); if (Math.random() < 0.5) FX.burst(e.clientX, e.clientY, "mix", 0.6); }
      }
    });
    // keyboard (desktop)
    window.addEventListener("keydown", (e) => {
      if (ORDER[current] !== "gallery") return;
      if (e.key === "ArrowRight") S.gallery.next(); if (e.key === "ArrowLeft") S.gallery.prev(); if (e.key === "Escape") lbClose();
    });
  }

  SW.debug = { enter: (i) => enter(i), next: next, ORDER: ORDER };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
