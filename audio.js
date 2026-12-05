/* ============================================================
   AUDIO — soft instrumental lullaby generated live (no files needed).
   Starts only after a user tap. Play/pause + volume with smooth fades.
   To use your own song instead, set musicFile in config.js.
   ============================================================ */
(function () {
  const SW = (window.SW = window.SW || {});

  const A = { ctx: null, master: null, playing: false, started: false, vol: 0.6, timer: null, step: 0, el: null, mediaGain: null };

  // Three romantic songs (same tempo, so beat-synced pages keep working).
  // Each bar = 8 steps. mel = 4 melody notes per bar (midi), played every 2 steps.
  const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const SONGS = [
    { // 1 "Moonlight Waltz" — D major, Canon-style
      bars: [
        { b: 38, t: [62, 66, 69, 74], mel: [78, 76, 74, 73] }, { b: 45, t: [61, 64, 69, 73], mel: [71, 69, 71, 73] },
        { b: 47, t: [62, 66, 71, 74], mel: [74, 73, 71, 69] }, { b: 42, t: [61, 66, 69, 73], mel: [67, 66, 67, 64] },
        { b: 43, t: [62, 67, 71, 74], mel: [67, 66, 64, 62] }, { b: 38, t: [62, 66, 69, 74], mel: [66, 69, 74, 73] },
        { b: 43, t: [62, 67, 71, 74], mel: [71, 74, 79, 74] }, { b: 45, t: [61, 64, 69, 73], mel: [73, 76, 81, 76] }],
      chime: [74, 78, 81, 86] },
    { // 2 "Heart Strings" — F major, tender
      bars: [
        { b: 41, t: [60, 65, 69, 72], mel: [72, 76, 77, 81] }, { b: 36, t: [60, 64, 67, 72], mel: [79, 76, 72, 76] },
        { b: 38, t: [62, 65, 69, 74], mel: [74, 77, 81, 77] }, { b: 46, t: [62, 65, 70, 74], mel: [74, 77, 82, 77] },
        { b: 41, t: [60, 65, 69, 72], mel: [81, 77, 76, 72] }, { b: 36, t: [60, 64, 67, 72], mel: [79, 76, 79, 84] },
        { b: 46, t: [62, 65, 70, 74], mel: [82, 77, 74, 77] }, { b: 36, t: [60, 64, 67, 72], mel: [76, 79, 84, 79] }],
      chime: [72, 77, 81, 84] },
    { // 3 "Forever Yours" — G major, glowing finale
      bars: [
        { b: 43, t: [62, 67, 71, 74], mel: [79, 83, 86, 83] }, { b: 38, t: [62, 66, 69, 74], mel: [81, 78, 74, 78] },
        { b: 40, t: [59, 64, 67, 71], mel: [83, 79, 76, 79] }, { b: 36, t: [60, 64, 67, 72], mel: [84, 79, 76, 79] },
        { b: 43, t: [62, 67, 71, 74], mel: [86, 83, 79, 83] }, { b: 38, t: [62, 66, 69, 74], mel: [85, 81, 78, 81] },
        { b: 36, t: [60, 64, 67, 72], mel: [84, 88, 91, 88] }, { b: 38, t: [62, 66, 69, 74], mel: [86, 90, 93, 90] }],
      chime: [79, 83, 86, 91] }
  ];
  A.song = 0; A.pending = null; A.songStart = 0;

  function makeCtx() {
    if (A.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    A.ctx = new AC();
    A.master = A.ctx.createGain();
    A.master.gain.value = 0;
    // gentle reverb-ish feedback delay
    const delay = A.ctx.createDelay(1.0); delay.delayTime.value = 0.38;
    const fb = A.ctx.createGain(); fb.gain.value = 0.38;
    const lp = A.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400;
    delay.connect(lp); lp.connect(fb); fb.connect(delay);
    A.bus = A.ctx.createGain(); A.bus.gain.value = 1;
    A.bus.connect(A.master); A.bus.connect(delay); lp.connect(A.master);
    A.master.connect(A.ctx.destination);
  }

  function tone(freq, t, dur, type, gain, detune) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.value = freq; if (detune) o.detune.value = detune;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.08, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(A.bus);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function bell(freq, t, dur, gain) {
    tone(freq, t, dur, "sine", gain);
    tone(freq * 2.01, t, dur * 0.6, "sine", gain * 0.25);
    tone(freq * 3.0, t, dur * 0.3, "sine", gain * 0.08);
  }

  // soft piano: triangle + sine, quick attack, long gentle decay
  function piano(freq, t, dur, gain) {
    tone(freq, t, dur, "triangle", gain);
    tone(freq * 2, t, dur * 0.5, "sine", gain * 0.3);
  }
  // warm string pad
  function pad(freq, t, dur, gain, det) {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain(), f = A.ctx.createBiquadFilter();
    o.type = "sawtooth"; o.frequency.value = freq; o.detune.value = det || 0;
    f.type = "lowpass"; f.frequency.value = 900;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(A.bus); o.start(t); o.stop(t + dur + 0.05);
  }

  const BEAT = 0.62; // seconds per step (kept constant: beat-sync pages rely on it)
  const ARP = [0, 1, 2, 3, 2, 1, 2, 3];
  function schedule() {
    if (!A.ctx) return;
    const t = A.ctx.currentTime + 0.05, sub = A.step % 8;
    if (sub === 0 && A.pending !== null) { A.song = A.pending; A.pending = null; A.songStart = A.step; }
    const S = SONGS[A.song], rel = A.step - A.songStart, bar = Math.floor(rel / 8) % S.bars.length, ch = S.bars[bar];
    // flowing piano arpeggio
    piano(mf(ch.t[ARP[sub]]), t, 2.2, 0.075);
    // bar start: deep bass + string pad
    if (sub === 0) {
      tone(mf(ch.b), t, BEAT * 8, "sine", 0.17);
      ch.t.forEach((m, i) => pad(mf(m - 12), t, BEAT * 8.5, 0.022, (i - 1.5) * 7));
    }
    // singing music-box melody
    if (sub % 2 === 0) bell(mf(ch.mel[sub / 2]), t + 0.02, 2.4, 0.06);
    A.step++;
  }

  // chapters -> songs (called from main.js)
  A.setSongFor = function (i) {
    const want = i <= 8 ? 0 : i <= 14 ? 1 : 2;
    if (want !== (A.pending !== null ? A.pending : A.song)) A.pending = want;
  };

  A.start = function () {
    if (A.started) return A.toggle(true);
    A.started = true;
    if (SW.CONFIG && SW.CONFIG.musicFile) {
      A.el = new Audio(SW.CONFIG.musicFile); A.el.loop = true; A.el.volume = 0;
      A.el.play().catch(() => {});
      A.fadeEl(A.vol, 1.6);
    } else {
      makeCtx();
      if (A.ctx.state === "suspended") A.ctx.resume();
      A.master.gain.cancelScheduledValues(A.ctx.currentTime);
      A.master.gain.setValueAtTime(0, A.ctx.currentTime);
      A.master.gain.linearRampToValueAtTime(A.vol, A.ctx.currentTime + 2.2);
      A.step = 0; A.songStart = 0; schedule();
      A.timer = setInterval(schedule, BEAT * 1000);
    }
    A.playing = true; A.ui();
  };

  A.fadeEl = function (to, secs) {
    const el = A.el; if (!el) return;
    const from = el.volume, t0 = performance.now();
    (function tick() {
      const k = Math.min(1, (performance.now() - t0) / (secs * 1000));
      el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) requestAnimationFrame(tick);
    })();
  };

  A.toggle = function (force) {
    if (!A.started) return A.start();
    const want = typeof force === "boolean" ? force : !A.playing;
    if (want === A.playing) return;
    A.playing = want;
    if (A.el) {
      if (want) { A.el.play().catch(() => {}); A.fadeEl(A.vol, 0.8); }
      else { A.fadeEl(0, 0.6); setTimeout(() => !A.playing && A.el.pause(), 700); }
    } else if (A.ctx) {
      const g = A.master.gain, now = A.ctx.currentTime;
      g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
      if (want) {
        A.ctx.resume();
        g.linearRampToValueAtTime(A.vol, now + 1.0);
        if (!A.timer) A.timer = setInterval(schedule, BEAT * 1000);
      } else {
        g.linearRampToValueAtTime(0, now + 0.7);
        setTimeout(() => { if (!A.playing) { clearInterval(A.timer); A.timer = null; A.ctx.suspend(); } }, 800);
      }
    }
    A.ui();
  };

  A.setVolume = function (v) {
    A.vol = v;
    if (!A.playing) return;
    if (A.el) A.el.volume = v;
    else if (A.ctx) A.master.gain.setTargetAtTime(v, A.ctx.currentTime, 0.1);
  };

  // little sparkle chime for interactions (also only after user tap)
  A.chime = function (n) {
    if (!A.ctx || !A.playing) return;
    const t = A.ctx.currentTime;
    const seq = SONGS[A.song].chime.map(mf);
    for (let i = 0; i < (n || 3); i++) bell(seq[i % 4], t + i * 0.09, 1.2, 0.05);
  };

  // swell used for the final surprise
  A.swell = function () {
    if (!A.ctx || !A.playing) return;
    const g = A.master.gain, now = A.ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(Math.min(1, A.vol * 1.35), now + 1.5);
    g.linearRampToValueAtTime(A.vol, now + 6);
  };

  A.ui = function () {
    const b = document.getElementById("musicBtn");
    if (!b) return;
    b.textContent = A.playing ? "❚❚" : "♪";
    b.classList.toggle("playing", A.playing);
  };

  SW.Audio = A;
})();
