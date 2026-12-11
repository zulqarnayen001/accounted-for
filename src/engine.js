/* engine.js: the lesson player. Stage scaling, a pausable clock, voice and captions, scenes, choices and feedback,
   medals, scoring and the player bar. The story itself is in app.js, the words are in lines.js. Public API: window.E */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const LINES = window.LINES, TEXT = window.TEXT, TRACK = window.TRACK, AIR = window.AIR;
  const stage = $("#stage"), sceneEl = $("#scene"), bar = $("#bar"), monitor = $("#monitor");
  const params = new URLSearchParams(location.search);

  /* ---------------- settings ---------------- */
  const P = { cc: true, sound: true, rm: matchMedia("(prefers-reduced-motion: reduce)").matches, notes: params.get("notes") === "1" };
  const setRm = (v) => { P.rm = v; document.body.classList.toggle("rm", v); };
  setRm(P.rm);

  /* ---------------- stage scaling ---------------- */
  let SCALE = 1;
  const frame = $("#frame");
  function fit() { SCALE = Math.min(innerWidth / 1280, innerHeight / 780); frame.style.transform = `translate(-50%,-50%) scale(${SCALE})`; }
  addEventListener("resize", fit); fit();
  /* a client point in stage pixels */
  const toStage = (cx, cy) => { const r = stage.getBoundingClientRect(); return { x: (cx - r.left) / SCALE, y: (cy - r.top) / SCALE }; };

  /* ---------------- media ---------------- */
  const IMG = (k) => `assets/img/${k}.webp`, VO = (id) => `assets/vo/${id}.mp3`, SFX = (k) => `assets/sfx/${k}.mp3`;
  const ALT = {
    apron: "Before dawn on a winter apron. A small turboprop trainer, number 214, is parked outside a hangar with one door lit.",
    kit: "Your gloved hands on an open tool drawer. Every tool sits in a foam pocket, and one socket pocket is empty.",
    desk: "Sergeant Ross at the line desk, phone to her ear, writing on a clipboard.",
    sgt: "Sergeant Ross has put the phone down and is looking straight at you.",
    pilot: "Captain Bello walks into the hangar in a flight suit, helmet bag on his shoulder, looking at you.",
    pilot_ok: "Captain Bello stands still, his bag on the floor, taking the news seriously.",
    pilot_walk: "Captain Bello walks out across the apron toward aircraft 214, his back to you.",
    taxi_bad: "Seen from the hangar door, aircraft 214 taxis away at dawn. Its chocks lie on the empty stand.",
    bench: "Your hands searching another tool drawer at a workbench. Through the door, 214 is being readied.",
    kit_full: "The tool drawer with every pocket full.",
    wrench: "The tool drawer in afternoon light. The pocket for the smallest wrench is empty.",
  };

  /* ---------------- abort control and the pausable clock ---------------- */
  class Abort extends Error {}
  let ctl = new AbortController();
  function guard(executor) {
    const s = ctl.signal;
    return new Promise((res, rej) => {
      if (s.aborted) return rej(new Abort());
      let cleanup = () => {};
      const onAbort = () => { cleanup(); rej(new Abort()); };
      s.addEventListener("abort", onAbort, { once: true });
      cleanup = executor((v) => { s.removeEventListener("abort", onAbort); res(v); }) || (() => {});
    });
  }
  /* every timer in the lesson runs on a clock that stops while the player is paused */
  let PAUSED = false;
  const FAST = Math.max(1, +params.get("fast") || 1); /* ?fast=8 runs the clock eight times faster with the voice off: for testing only */
  function after(ms, fn) {
    let left = ms / FAST, last = performance.now();
    const id = setInterval(() => { const now = performance.now(); if (!PAUSED) left -= now - last; last = now; if (left <= 0) { clearInterval(id); fn(); } }, 25);
    return () => clearInterval(id);
  }
  const wait = (ms) => guard((done) => after(ms, done));
  const bus = new EventTarget();
  const signal = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
  const ui = (name) => guard((done) => { const h = (e) => { bus.removeEventListener(name, h); done(e.detail); }; bus.addEventListener(name, h); return () => bus.removeEventListener(name, h); });
  /* wait for a Linebook action that matches */
  const lbUntil = (pred) => guard((done) => window.LB.on((e) => { if (pred(e)) done(e); }));
  /* first of several promises; the rest are left to the abort signal */
  const race = (...ps) => Promise.race(ps);

  /* ---------------- audio ---------------- */
  const music = new Audio(), voice = new Audio(), ambA = new Audio(), ambB = new Audio(), loopA = new Audio();
  [ambA, ambB, music, loopA].forEach((a) => (a.loop = true));
  let ambCur = ambA, musicVol = 0, ducked = false;
  const fades = new Map();
  function fade(a, to, ms = 900) {
    clearInterval(fades.get(a));
    if (!P.sound) { a.volume = 0; return; }
    const from = a.volume, t0 = performance.now();
    if (to > 0 && a.paused && !PAUSED) a.play().catch(() => {});
    const id = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(id); if (to === 0) a.pause(); }
    }, 40);
    fades.set(a, id);
  }
  function setMusic(v) { musicVol = v; if (!music.src) music.src = SFX("music"); fade(music, ducked ? v * 0.45 : v, 1400); }
  function amb(k, v = 0.26) {
    if (ambCur.dataset && ambCur._k === k) return;
    const next = ambCur === ambA ? ambB : ambA;
    fade(ambCur, 0, 1200);
    if (!k) { ambCur._k = null; return; }
    next.src = SFX("amb_" + k); next.volume = 0; next._k = k; ambCur = next;
    fade(next, v, 1400);
  }
  function loopSfx(k, v = 0.5) { if (!k) { fade(loopA, 0, 1500); return; } loopA.src = SFX(k); loopA.volume = 0; fade(loopA, v, 2200); }
  function sfx(k, v = 0.6) { if (!P.sound) return; const a = new Audio(SFX(k)); a.volume = v; a.play().catch(() => {}); }

  /* ---------------- captions ---------------- */
  const SPK = {
    nar: { name: "Narrator" },
    sgt: { name: "Sgt Claire Ross", role: "Line supervisor", face: "sgt" },
    cap: { name: "Capt Tunde Bello", role: "Pilot, aircraft 214", face: "cap" },
    nov: { name: "Cpl Dan Novak", role: "Night shift", phone: true },
  };
  const narIcon = '<div class="nar"><svg viewBox="0 0 24 24"><path fill="#f5efe2" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11Z"/></svg></div>';
  const phIcon = '<div class="nar"><svg viewBox="0 0 24 24"><path fill="#f2c230" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1 11.4 11.4 0 0 0 .6 3.6 1 1 0 0 1-.25 1z"/></svg></div>';
  const escH = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  let task = null, lastLine = null;
  const transcript = [];
  function whoHTML(spk) {
    const s = SPK[spk] || SPK.nar;
    const pic = s.face ? `<img src="${IMG("face_" + s.face)}" alt="">` : s.phone ? phIcon : narIcon;
    return `${pic}<div class="who-name">${s.name}${s.role ? `<span>${s.role}</span>` : ""}${s.phone ? '<span class="ph">On the phone</span>' : ""}</div>`;
  }
  function caption(spk, text) {
    $("#who").innerHTML = whoHTML(spk);
    $("#capText").innerHTML = escH(text);
    $("#barBtns").innerHTML = "";
    bar.classList.remove("task");
    bar.classList.toggle("nocc", !P.cc);
    bar.classList.add("on");
  }
  const hideBar = () => bar.classList.remove("on");
  /* a task line that stays up while the learner works, with optional buttons */
  function setTask(t) { task = t; drawTask(); }
  function drawTask() {
    if (!task) return;
    $("#who").innerHTML = whoHTML("nar");
    $("#capText").innerHTML = `<span class="tasklabel">${escH(task.label || "Your task")}</span>${escH(task.text)}${task.nudge ? `<span class="nudge">${escH(task.nudge)}</span>` : ""}`;
    const b = $("#barBtns");
    b.innerHTML = "";
    (task.buttons || []).forEach((x) => {
      const el = document.createElement("button");
      el.className = "btn " + (x.cls || "ghost");
      el.textContent = x.label;
      if (x.off) el.disabled = true;
      el.onclick = x.fn;
      b.appendChild(el);
    });
    bar.classList.add("task", "on");
    bar.classList.remove("nocc");
  }
  function nudge(text) { if (!task) return; task.nudge = text; drawTask(); }
  function clearTask() { task = null; }

  /* say a line: voice and caption together. Resolves when the line ends, after a short beat, so lines never run together.
     The player bar can replay or skip the line that is playing. While a line plays, the practice screen waits. */
  let curLine = null, chSaid = 0, LISTEN = 0;
  const RATE = window.VO_RATE || {};
  const est = (t) => 900 + t.length * 58;
  const gapFor = (text, o) => o.gap ?? ((o.film ? 950 : 650) + Math.min(600, text.length * 3));
  function duck(on) { ducked = on; if (musicVol > 0) fade(music, on ? musicVol * 0.45 : musicVol, 400); }
  function say(id, opts = {}) {
    const L = LINES[id];
    if (!L) return Promise.resolve();
    const [spk, text] = L;
    lastLine = id; chSaid++;
    transcript.push([spk, text]); renderTranscript();
    caption(spk, text); duck(true);
    LISTEN++; monitor.classList.add("listening");
    let locked = true;
    const unlock = () => { if (!locked) return; locked = false; LISTEN = Math.max(0, LISTEN - 1); if (!LISTEN) monitor.classList.remove("listening"); };
    return guard((done) => {
      let fin = false, stopGap = null, stopEst = null;
      const me = { id, text };
      curLine = me;
      const finish = () => { stopGap = null; unlock(); if (curLine === me) curLine = null; if (task && !opts.keep) drawTask(); else if (!opts.keep && !opts.hold) hideBar(); done(); };
      const end = (now) => {
        if (fin) return; fin = true;
        stopEst && stopEst();
        voice.onended = null; voice.onerror = null;
        duck(false); me.spoken = true;
        const g = now ? 0 : gapFor(text, opts);
        if (g) stopGap = after(g, finish); else finish();
      };
      const play = () => {
        fin = false; me.spoken = false;
        if (P.sound) {
          voice.src = VO(id); voice.volume = 1; voice.preservesPitch = true;
          voice.defaultPlaybackRate = voice.playbackRate = RATE[id] || 1;
          voice.onended = () => end();
          voice.onerror = () => { stopEst = after(est(text), () => end()); };
          voice.play().catch(() => { if (!fin && !stopEst) stopEst = after(est(text), () => end()); });
        } else stopEst = after(est(text), () => end());
      };
      me.skip = () => { if (!fin) { voice.pause(); end(true); } else if (stopGap) { stopGap(); finish(); } };
      me.replay = () => { if (stopGap) { stopGap(); stopGap = null; } stopEst && stopEst(); stopEst = null; caption(spk, text); duck(true); play(); };
      play();
      return () => { stopGap && stopGap(); stopEst && stopEst(); unlock(); fin = true; if (curLine === me) curLine = null; voice.onended = null; voice.pause(); duck(false); };
    });
  }
  function renderTranscript() { $("#trList").innerHTML = transcript.map(([s, t]) => `<p><b>${(SPK[s] || SPK.nar).name}:</b> ${escH(t)}</p>`).join(""); }

  /* ---------------- scenes and views ---------------- */
  function scene(key, o = {}) {
    const old = [...sceneEl.querySelectorAll(".shot")];
    const d = document.createElement("div");
    d.className = "shot" + (o.kb ? " kb-" + o.kb : "");
    d.setAttribute("role", "img"); d.setAttribute("aria-label", ALT[key] || "");
    const im = document.createElement("img");
    im.alt = ""; im.onerror = () => im.remove(); im.src = IMG(key);
    d.appendChild(im);
    d.insertAdjacentHTML("beforeend", '<div class="vignette"></div>');
    sceneEl.appendChild(d);
    requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("on")));
    setTimeout(() => old.forEach((x) => x.remove()), o.cut ? 60 : 1000);
    return d;
  }
  const dim = (on) => sceneEl.classList.toggle("dim", on);
  /* scene | 3d | sim */
  function view(v) {
    stage.dataset.view = v;
    if (v === "3d" && AIR.ok) AIR.start(); else AIR.stop();
    stage.classList.toggle("no3d", v === "3d" && !AIR.ok);
  }

  /* ---------------- highlight ring and scripted cursor ---------------- */
  const ringEl = $("#ring"), cur = $("#cursor");
  let ringT = null;
  const rectOf = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(); return { x: (r.left - s.left) / SCALE, y: (r.top - s.top) / SCALE, w: r.width / SCALE, h: r.height / SCALE }; };
  function ring(target) {
    ringT = typeof target === "function" ? target : target ? () => target : null;
    if (!ringT) ringEl.classList.remove("on");
  }
  (function ringLoop() {
    if (ringT) {
      const el = ringT();
      if (el && el.isConnected) { const r = rectOf(el); Object.assign(ringEl.style, { left: r.x - 7 + "px", top: r.y - 7 + "px", width: r.w + 14 + "px", height: r.h + 14 + "px" }); ringEl.classList.add("on"); }
      else ringEl.classList.remove("on");
    }
    requestAnimationFrame(ringLoop);
  })();
  async function cursorTo(el) {
    if (!el) return;
    const r = rectOf(el);
    cur.classList.add("on");
    cur.style.left = r.x + Math.min(r.w - 12, r.w * 0.5) + "px"; cur.style.top = r.y + r.h * 0.55 + "px";
    await wait(P.rm ? 150 : 800);
  }
  async function cursorClick(el, fn) {
    await cursorTo(el);
    cur.classList.remove("tap"); void cur.offsetWidth; cur.classList.add("tap");
    sfx("skip", 0.25);
    await wait(260);
    fn && fn();
    await wait(350);
  }
  const hideCursor = () => cur.classList.remove("on");

  /* ---------------- HUD ---------------- */
  const setClock = (t) => ($("#clockTime").textContent = t);
  function setStatus(kind, text) { const s = $("#status"); s.className = "status " + (kind || ""); $("#statusText").textContent = text; }
  let toastOff = null;
  function toast(text, kind = "", ms = 3600) {
    const t = $("#toast");
    t.className = "on " + kind; t.textContent = text;
    toastOff && toastOff();
    toastOff = after(ms, () => t.classList.remove("on"));
  }
  async function card(kicker, title, sub, ms = 2400, listHTML = "") {
    $("#cardInner").innerHTML = `<div class="k">${escH(kicker)}</div><h2>${escH(title)}</h2>${sub ? `<p>${escH(sub)}</p>` : ""}${listHTML}`;
    $("#card").classList.add("on");
    if (ms) { await wait(ms); $("#card").classList.remove("on"); await wait(500); }
  }
  const cardOff = () => $("#card").classList.remove("on");
  function note(ch) {
    const n = TEXT.notes[ch], el = $("#notes");
    el.classList.toggle("has", !!n);
    if (n) { $("#notesT").textContent = n[0]; $("#notesB").textContent = n[1]; }
  }
  function callCard(name, sub) { const c = $("#call"); if (!name) { c.hidden = true; return; } $("#callName").textContent = name; $("#callSub").textContent = sub; c.hidden = false; }

  /* ---------------- choices and feedback ---------------- */
  const choiceEl = $("#choice");
  let keyPick = null;
  /* o: { kind: "do"|"say", kicker, q, see, options:[{id,label}], disabled:Set } -> the chosen option */
  function choose(o) {
    hideBar();
    choiceEl.classList.remove("answered");
    $("#choiceK").textContent = o.kicker || ""; $("#choiceQ").textContent = o.q; $("#choiceSee").textContent = o.see || "";
    const list = $("#choiceList"); list.innerHTML = "";
    return guard((done) => {
      const pick = (opt) => { keyPick = null; done(opt); };
      o.options.forEach((opt, i) => {
        const li = document.createElement("li"), b = document.createElement("button");
        b.className = "opt " + (o.kind || "do");
        b.innerHTML = `<span class="key" aria-hidden="true">${i + 1}</span><span>${escH(opt.label)}</span>`;
        if (o.disabled && o.disabled.has(opt.id)) b.disabled = true; else b.onclick = () => pick(opt);
        li.appendChild(b); list.appendChild(li);
      });
      keyPick = (n) => { const opt = o.options[n - 1]; if (opt && !(o.disabled && o.disabled.has(opt.id))) pick(opt); };
      choiceEl.classList.add("on");
      const first = list.querySelector("button:not([disabled])");
      first && first.focus({ preventScroll: true });
      return () => { keyPick = null; };
    });
  }
  /* verdict in the same panel; resolves when the learner moves on */
  function feedback(v, title, body, btnLabel) {
    const mark = { best: "✓", ok: "↗", bad: "✕", info: "i" }[v] || "i";
    const fb = $("#choiceFb");
    fb.className = "fb " + (v === "info" ? "ok" : v);
    fb.innerHTML = `<div class="verdict" aria-hidden="true">${mark}</div><div class="txt"><b>${escH(title)}</b><span>${escH(body)}</span></div><button class="btn primary">${escH(btnLabel || "Continue")}</button>`;
    hideBar();
    choiceEl.classList.add("on", "answered");
    sfx(v === "bad" ? "err" : "chime", v === "bad" ? 0.4 : 0.3);
    return guard((done) => {
      const b = fb.querySelector("button");
      const stopPulse = after(1600, () => b.classList.add("pulse"));
      b.onclick = () => { choiceEl.classList.remove("on", "answered"); done(); };
      b.focus({ preventScroll: true });
      return stopPulse;
    });
  }
  const closeChoice = () => choiceEl.classList.remove("on", "answered");

  /* ---------------- results, medals, scoring ---------------- */
  const MAX = { d1: 8, d2: 8, search: 24, record: 20, walk: 10, tform: 20, tq: 10 };
  const R = { pts: {}, medals: {}, survey: {} };
  const M = {};
  const mStart = (id) => (M[id] = { slips: 0, hints: 0 });
  const slip = (id) => M[id] && M[id].slips++;
  const hintUsed = (id) => M[id] && M[id].hints++;
  const addPts = (bucket, n) => { R.pts[bucket] = (R.pts[bucket] || 0) + n; };
  const total = () => Math.round(Object.values(R.pts).reduce((a, b) => a + b, 0));
  function drawTray() { $("#medalTray").innerHTML = Object.entries(R.medals).map(([k, g]) => `<span class="mini-medal ${g}" title="${escH(TEXT.medals[k][0])}: ${g}">${g === "gold" ? "G" : "S"}</span>`).join(""); }
  /* gold: right first time with no hint. silver: got there after a slip or a hint. grade can be forced (FOD walk). */
  async function award(id, grade) {
    const m = M[id] || { slips: 0, hints: 0 };
    const g = grade === undefined ? (m.slips || m.hints ? "silver" : "gold") : grade;
    if (!g) return;
    R.medals[id] = g; drawTray();
    const [lbl, sub] = TEXT.medals[id];
    $("#medalDisc").className = "medal-disc " + g; $("#medalLbl").textContent = `${g === "gold" ? "Gold" : "Silver"}: ${lbl}`; $("#medalSub").textContent = sub;
    $("#medal").classList.add("on"); sfx("chime", 0.5);
    await wait(2300);
    $("#medal").classList.remove("on");
    await wait(350);
  }
  /* A scored decision. First choice sets the score: best = full, ok = half, bad = none.
     A bad choice plays its consequence (hooks.run), shows why, and comes back with that option struck out. */
  async function decision(key, cfg, h = {}) {
    const t0 = performance.now(), disabled = new Set();
    let first = null;
    for (;;) {
      const o = await choose({ kind: h.kind, kicker: cfg.kicker, q: cfg.q, see: cfg.see, options: cfg.options, disabled });
      closeChoice();
      if (!first) {
        first = o;
        const best = cfg.options.find((x) => x.v === "best");
        if (h.bucket) addPts(h.bucket, o.v === "best" ? h.pts : o.v === "ok" ? h.pts / 2 : 0);
        if (o.v !== "best" && h.medal) slip(h.medal);
        TRACK.interaction({ id: key, desc: cfg.q + (cfg.see ? " " + cfg.see : ""), choices: cfg.options.map((x) => ({ id: x.id, label: x.label })), response: [o.id], correct: [best.id],
          result: o.v === "best" ? "correct" : o.v === "ok" ? "neutral" : "incorrect", weight: h.pts || 0, ms: performance.now() - t0 });
        h.save && h.save();
      }
      if (h.run && h.run[o.id]) await h.run[o.id](o);
      await feedback(o.v, o.title || (o.v === "best" ? "Right call" : o.v === "ok" ? "Good call" : "Not this one"), o.fb, o.v === "bad" ? (h.rewind ? "Rewind and choose again" : "Choose again") : "Continue");
      if (o.v !== "bad") return o;
      disabled.add(o.id);
      if (h.rewind) await h.rewind();
    }
  }

  /* ---------------- player: chapters, seek, pause ---------------- */
  const SEG = TEXT.chapters;
  let CH = {}, running = null, started = false, onChapter = null;
  const segIdx = () => SEG.findIndex((g) => g[0] === running);
  const seekEl = $("#seek");
  seekEl.innerHTML = SEG.map(([id, t, sec], i) => `<button class="seg" data-seg="${id}" style="flex:${sec}" aria-label="Chapter ${i + 1} of ${SEG.length}: ${t}"><span class="trk"><span class="fill"></span></span><span class="tip">${i + 1}. ${t}</span></button>`).join("");
  seekEl.querySelectorAll(".seg").forEach((b) => (b.onclick = () => begin(b.dataset.seg)));
  function drawSeek() {
    const ci = Math.max(0, segIdx());
    seekEl.querySelectorAll(".seg").forEach((b, i) => { b.classList.toggle("done", i < ci); b.classList.toggle("cur", i === ci); b.toggleAttribute("aria-current", i === ci); if (i !== ci) b.querySelector(".fill").style.width = i < ci ? "100%" : "0"; });
    $("#plNum").textContent = `Chapter ${ci + 1} of ${SEG.length}`; $("#plName").textContent = SEG[ci][1];
    $("#chapters").querySelectorAll(".ch").forEach((b, i) => b.classList.toggle("cur", i === ci));
  }
  (function playerLoop() {
    const ci = segIdx();
    if (ci >= 0 && started) {
      let part = 0;
      if (curLine && !curLine.spoken && P.sound && voice.duration > 0) part = Math.min(1, voice.currentTime / voice.duration); else if (curLine && curLine.spoken) part = 1;
      const f = Math.min(0.97, Math.max(0, (chSaid - 1 + part) / SEG[ci][3]));
      const fill = seekEl.children[ci] && seekEl.children[ci].querySelector(".fill");
      if (fill) fill.style.width = (f * 100).toFixed(1) + "%";
    }
    $("#plSkip").disabled = !curLine; $("#plBack").disabled = !started || (!curLine && !lastLine);
    requestAnimationFrame(playerLoop);
  })();
  function cleanup() {
    voice.pause(); clearTask(); ring(null); hideCursor(); hideBar(); closeChoice(); callCard(null); cardOff(); dim(false);
    $("#debrief").classList.remove("on"); $("#medal").classList.remove("on"); $("#toast").classList.remove("on");
    $("#strip").classList.remove("on"); $("#pins").classList.remove("on"); $("#walkHud").classList.remove("on"); $("#walkList").classList.remove("on");
    monitor.classList.remove("listening"); LISTEN = 0; loopSfx(null);
    AIR.ok && (AIR.orbit(false), AIR.shift(0, true), AIR.track(null));
  }
  async function go(name) {
    setPaused(false);
    started = true; document.body.classList.add("playing");
    chSaid = 0; curLine = null;
    ctl.abort(); ctl = new AbortController();
    cleanup();
    $("#start").classList.add("off"); setTimeout(() => ($("#start").style.display = "none"), 950);
    $("#chapters").classList.remove("on");
    let n = name; const my = ctl;
    try {
      while (n && my === ctl) {
        chSaid = 0; running = n; drawSeek(); note(n);
        $("#hud").classList.toggle("on", n !== "opening");
        onChapter && onChapter(n);
        n = await CH[n]();
        if (my === ctl) cleanup();
      }
    } catch (e) { if (!(e instanceof Abort)) console.error(e); }
  }
  /* pause freezes the voice, sound, animations, the 3D scene and every timer */
  const held = [];
  /* the menu pauses the lesson while it is open, and hands it back when it closes without a jump */
  let menuHeld = false;
  function menuSync() {
    const on = $("#chapters").classList.contains("on");
    if (on && started && !PAUSED) { setPaused(true); menuHeld = true; }
    else if (!on && menuHeld) { menuHeld = false; setPaused(false); }
  }
  function setPaused(v) {
    if (v === PAUSED || (v && !started)) return;
    if (!v) { menuHeld = false; $("#chapters").classList.remove("on"); }
    PAUSED = v;
    document.body.classList.toggle("playing", !v);
    $("#pauseOv").classList.toggle("on", v);
    $("#plPlay").setAttribute("aria-label", v ? "Play (Space)" : "Pause (Space)");
    AIR.ok && AIR.pause(v);
    if (v) {
      held.length = 0;
      [voice, music, ambA, ambB, loopA].forEach((a) => { if (!a.paused) { a.pause(); held.push(a); } });
      stage.getAnimations({ subtree: true }).forEach((a) => { if (a.playState === "running") { a.pause(); a.__held = true; } });
      $("#pauseOv").focus();
    } else {
      held.splice(0).forEach((a) => a.play().catch(() => {}));
      stage.getAnimations({ subtree: true }).forEach((a) => { if (a.__held) { a.__held = false; a.play(); } });
    }
  }
  function replayLine() {
    if (!started) return;
    setPaused(false);
    if (curLine) { curLine.replay(); return; }
    if (!lastLine) return;
    const [spk, text] = LINES[lastLine];
    caption(spk, text);
    const back = () => { if (task) drawTask(); else if (!choiceEl.classList.contains("on")) hideBar(); };
    if (P.sound) { voice.src = VO(lastLine); voice.playbackRate = RATE[lastLine] || 1; voice.onended = back; voice.onerror = back; voice.play().catch(back); } else after(est(text), back);
  }
  const skipLine = () => { if (curLine) { setPaused(false); curLine.skip(); } };
  let startAt = "opening";
  function begin(ch) {
    if (!started) { toggleCc($("#optCc").checked); toggleSnd($("#optSnd").checked && FAST === 1); setRm($("#optRm").checked); toggleNotes($("#optNotes").checked); }
    go(ch || startAt);
  }
  function toggleCc(v) { P.cc = v ?? !P.cc; $("#ccBtn").setAttribute("aria-pressed", P.cc); $("#optCc").checked = P.cc; bar.classList.toggle("nocc", !P.cc && !bar.classList.contains("task")); }
  function toggleSnd(v) {
    P.sound = v ?? !P.sound;
    $("#sndBtn").setAttribute("aria-pressed", P.sound); $("#optSnd").checked = P.sound;
    if (!P.sound) [music, ambA, ambB, voice, loopA].forEach((a) => a.pause());
    else if (!PAUSED && started) { if (musicVol) setMusic(musicVol); if (ambCur._k) { ambCur.play().catch(() => {}); fade(ambCur, 0.26, 600); } }
  }
  function toggleNotes(v) { P.notes = v ?? !P.notes; document.body.classList.toggle("notes-on", P.notes); $("#notesBtn").setAttribute("aria-pressed", P.notes); $("#optNotes").checked = P.notes; }
  const drawer = (id, on) => { const el = $(id); const v = on ?? !el.classList.contains("on"); ["#chapters", "#transcript", "#about"].forEach((x) => x !== id && $(x).classList.remove("on")); el.classList.toggle("on", v); menuSync(); if (v) { const f = (id === "#chapters" && el.querySelector(".ch.cur")) || el.querySelector(id === "#chapters" ? ".ch" : "button, [tabindex]"); f && f.focus({ preventScroll: true }); } };

  $("#plPlay").onclick = () => (started ? setPaused(!PAUSED) : begin());
  $("#pauseOv").onclick = () => setPaused(false);
  $("#plBack").onclick = replayLine; $("#plSkip").onclick = skipLine;
  $("#ccBtn").onclick = () => toggleCc(); $("#sndBtn").onclick = () => toggleSnd(); $("#notesBtn").onclick = () => toggleNotes();
  $("#trBtn").onclick = () => drawer("#transcript"); $("#menuBtn").onclick = () => drawer("#chapters"); $("#aboutBtn").onclick = () => drawer("#about");
  document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); });
  addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select") || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (e.shiftKey && AIR.ok && stage.dataset.view === "3d" && AIR.state.orbit && k.startsWith("arrow")) { e.preventDefault(); AIR.nudge(k === "arrowleft" ? 0.12 : k === "arrowright" ? -0.12 : 0, k === "arrowup" ? 0.06 : k === "arrowdown" ? -0.06 : 0, 0); return; }
    if (AIR.ok && stage.dataset.view === "3d" && AIR.state.orbit && (k === "+" || k === "=" || k === "-")) { AIR.nudge(0, 0, k === "-" ? 0.1 : -0.1); return; }
    if ((k === " " || k === "k") && !e.target.matches("button")) { e.preventDefault(); started ? setPaused(!PAUSED) : begin(); }
    else if (k === "arrowleft" && !e.target.closest("#seek, .likert, .tabs")) replayLine();
    else if (k === "arrowright" && !e.target.closest("#seek, .likert, .tabs")) skipLine();
    else if (k === "p") drawer("#chapters");
    else if (k === "c") toggleCc();
    else if (k === "m") toggleSnd();
    else if (k === "t") drawer("#transcript");
    else if (k === "d") toggleNotes();
    else if (k === "i") drawer("#about");
    else if (k === "escape") { ["#chapters", "#transcript", "#about"].forEach((x) => $(x).classList.remove("on")); menuSync(); }
    else if (keyPick && /^[1-4]$/.test(k)) keyPick(+k);
  });

  window.E = {
    $, P, params, TEXT, LINES, escH, toStage, wait, after, ui, signal, guard, lbUntil, race,
    say, scene, dim, view, ring, cursorTo, cursorClick, hideCursor, setClock, setStatus, toast, card, cardOff, callCard,
    setTask, nudge, clearTask, hideBar, choose, feedback, closeChoice, decision,
    R, M, MAX, mStart, slip, hintUsed, addPts, total, award, drawTray,
    amb, setMusic, sfx, loopSfx, go, begin, drawer, drawSeek, setPaused, toggleNotes,
    chapters(map, hook) { CH = map; onChapter = hook; },
    setStart(ch) { startAt = ch; },
    get running() { return running; }, get scale() { return SCALE; }, get paused() { return PAUSED; },
  };
})();
