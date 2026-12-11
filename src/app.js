/* app.js: the lesson itself, one function per chapter. Each returns the name of the next chapter.
   The player (voice, captions, choices, medals, pause) is in engine.js. The words are in lines.js. */
(function () {
  "use strict";
  const E = window.E, AIR = window.AIR, LB = window.LB, TRACK = window.TRACK, TEXT = window.TEXT;
  const { $, say, scene, dim, view, wait, after, ui, signal, guard, lbUntil, ring, cursorClick, hideCursor, setClock, setStatus, toast, card, cardOff, callCard,
    setTask, nudge, clearTask, choose, closeChoice, feedback, decision, R, MAX, mStart, slip, hintUsed, addPts, total, award, amb, setMusic, sfx, loopSfx, escH } = E;
  const stage = $("#stage"), canvas = $("#gl"), pins = $("#pins"), strip = $("#strip");

  /* ---------------- start-up ---------------- */
  const saved = TRACK.init();
  AIR.init(canvas);
  LB.mount($("#lb"));
  $("#stKicker").textContent = TEXT.kicker; $("#stTitle").textContent = TEXT.title; $("#stLede").textContent = TEXT.lede;
  $("#stMeta").textContent = TEXT.meta + " · " + TRACK.label(); $("#stDisc").textContent = TEXT.disclaimer;
  $("#optRm").checked = E.P.rm; $("#optNotes").checked = E.P.notes;
  scene("apron", { kb: "in" });

  const CHS = TEXT.chapters;
  const save = () => TRACK.progress({ ch: E.running, R }, Math.max(0, CHS.findIndex((c) => c[0] === E.running)) / CHS.length);
  if (saved && saved.ch && saved.ch !== "opening") {
    Object.assign(R.pts, (saved.R && saved.R.pts) || {}); Object.assign(R.medals, (saved.R && saved.R.medals) || {}); Object.assign(R.survey, (saved.R && saved.R.survey) || {});
    E.drawTray();
    const b = $("#resumeBtn"); b.hidden = false;
    b.textContent = `Carry on from “${(CHS.find((c) => c[0] === saved.ch) || CHS[0])[1]}”`;
    b.onclick = () => E.begin(saved.ch);
  }
  /* a fresh start clears earlier results; "Carry on" and a reviewer's ?chapter= link keep them */
  $("#startBtn").onclick = () => {
    const ch = E.params.get("chapter");
    if (!ch) { TRACK.reset(); for (const k of ["pts", "medals", "survey"]) for (const j in R[k]) delete R[k][j]; E.drawTray(); }
    E.begin(ch || "opening");
  };
  $("#rotateOk").onclick = () => $("#rotate").classList.add("off");
  if (E.params.get("chapter")) E.setStart(E.params.get("chapter"));

  $("#chapters").innerHTML = `<div class="ch-head"><h2>Menu</h2><p>Jump to any chapter. Each one works on its own.</p><button class="ch-x" id="menuClose" aria-label="Close the menu (Escape)">×</button></div><div class="ch-grid">` +
    CHS.map(([id, t, , , what], i) => `<button class="ch" data-ch="${id}"><b>${i + 1}</b><span><strong>${t}</strong><small>${what}</small></span></button>`).join("") +
    `</div><p class="ch-foot">Scores count the first time you go through a chapter.</p>`;
  $("#chapters").querySelectorAll(".ch").forEach((b) => (b.onclick = () => E.begin(b.dataset.ch)));
  $("#menuClose").onclick = () => E.drawer("#chapters", false);
  $("#menuStart").onclick = () => E.drawer("#chapters", true);

  $("#about").innerHTML = `<h2>About this sample</h2><div class="cols"><div>
      <h3>What it shows</h3><ul><li>A film opening, then one case carried through every chapter</li><li>Branching decisions where a wrong choice plays out before the feedback</li>
      <li>Software practice in three steps: watch, try with guidance, then do it scored</li><li>A real-time 3D aircraft to search, and a timed FOD walk</li>
      <li>A second, unguided case to test whether the skill transfers</li><li>Medals, a first-attempt score with a pass mark of 80, and a debrief</li></ul>
      <h3>Tracking</h3><p>One package reports to SCORM 1.2 or SCORM 2004, and can send xAPI statements to a learning record store. It saves progress and resumes. The debrief shows exactly what was recorded.</p>
    </div><div>
      <h3>Accessibility</h3><ul><li>Every task can be done with the keyboard, including the 3D chapters</li><li>Captions, a full transcript, and a text description for every picture</li>
      <li>Pause stops everything: voice, timers, animation and the walk clock</li><li>A reduced-motion setting, and a version of the 3D chapters that works without 3D graphics</li></ul>
      <h3>Keys</h3><p><kbd>Space</kbd> pause · <kbd>←</kbd> replay line · <kbd>→</kbd> skip line · <kbd>1</kbd>–<kbd>3</kbd> choose · <kbd>C</kbd> captions · <kbd>M</kbd> sound · <kbd>T</kbd> transcript · <kbd>P</kbd> menu · <kbd>D</kbd> design notes · <kbd>Shift</kbd>+arrows look around</p>
      <h3>How it's built</h3><p>Plain JavaScript, HTML and CSS. No authoring tool, no libraries and no outside requests, so it runs on a closed network. The aircraft is drawn in WebGL.</p>
    </div></div>
    <div class="foot"><span>${escH(TEXT.disclaimer)}<br>Designed and developed by Zulqar Nayen.</span><button class="btn primary" id="aboutClose">Close</button></div>`;
  $("#aboutClose").onclick = () => E.drawer("#about", false);
  E.drawSeek();

  /* ---------------- 3D helpers ---------------- */
  const fly = (s, ms = 1400) => (AIR.ok ? guard((done) => { AIR.flyTo(s, E.P.rm ? 60 : ms).then(done); }) : wait(250));
  const PIN_AT = { nose: [4.75, 1.55, 0], pitot: [1.72, 1.2, -3.6], lwing: [0.62, 1.2, -2.25], tail: [-3.0, 1.6, -0.4], rwheel: [1.15, 0.25, 2.15], cowl: [3.15, 1.62, 0.6] };
  const ST = TEXT.stations;
  let pinEls = {};
  AIR.onFrame = () => {
    for (const id in pinEls) { const p = AIR.project(PIN_AT[id]); const el = pinEls[id]; el.style.left = p.x + "px"; el.style.top = p.y + "px"; el.style.visibility = p.front && p.y < 590 && p.y > 60 ? "visible" : "hidden"; }
  };
  function drawStations(done, cur) {
    strip.innerHTML = ""; pins.innerHTML = ""; pinEls = {};
    ST.forEach((s, i) => {
      const c = document.createElement("button");
      c.className = "chipbtn" + (done.has(s.id) ? " done" : "") + (cur === s.id ? " cur" : "");
      c.innerHTML = `<b>${done.has(s.id) ? "✓" : i + 1}</b>${escH(s.n)}<span class="sr">${done.has(s.id) ? " (done)" : ""}</span>`;
      c.disabled = done.has(s.id) || !!cur;
      c.onclick = () => signal("station", s.id);
      strip.appendChild(c);
      if (AIR.ok && !cur) {
        const p = document.createElement("button");
        p.className = "pin" + (done.has(s.id) ? " done" : ""); p.textContent = done.has(s.id) ? "✓" : i + 1;
        p.setAttribute("aria-label", `Station ${i + 1}: ${s.n}${done.has(s.id) ? " (done)" : ""}`); p.tabIndex = -1;
        if (!done.has(s.id)) p.onclick = () => signal("station", s.id);
        pins.appendChild(p); pinEls[s.id] = p;
      }
    });
    strip.classList.add("on"); pins.classList.toggle("on", !cur);
  }
  /* station options carry one line of feedback; split it into a verdict and a reason */
  function stOpt(o) {
    let title = "Not this one", fb = o.fb;
    if (o.v === "ok") { const i = fb.indexOf(". "); title = fb.slice(0, i); fb = fb.slice(i + 2); }
    else if (o.v === "best") { title = "Right call"; fb = fb.replace(/^Right\. /, ""); }
    return Object.assign({}, o, { title, fb });
  }

  /* ---------------- Linebook helpers ---------------- */
  /* point at the next thing to do on an open form */
  function showNext(def, submitAct) {
    const w = LB.firstWrong(def), S = LB.state();
    if (!w) { ring(() => LB.q(submitAct)); return "Everything is filled in. Submit it."; }
    const f = w.f, v = S.form[f.k];
    if (f.check) { ring(() => LB.q("toggle", null, f.k)); return "Tick the box that's highlighted."; }
    if (f.multi) {
      const extra = (v || []).find((x) => !f.ok.includes(x)), miss = f.ok.find((x) => !(v || []).includes(x));
      ring(() => LB.q("multi", extra || miss, f.k));
      return extra ? "Clear the one that's highlighted." : "Tick the one that's highlighted.";
    }
    ring(() => LB.q("set", f.ok, f.k));
    return "Choose the one that's highlighted.";
  }
  /* record each field of a submitted form as its own interaction */
  function recordForm(prefix, def, e, each, bucket) {
    let right = 0;
    def.forEach((f) => {
      const v = e.form[f.k], ok = !e.errs[f.k];
      const exact = ok && !(f.alt && Array.isArray(v) && [...v].sort().join() !== f.ok.join());
      const pts = exact ? each : ok ? Math.round(each * 0.6) : 0;
      addPts(bucket, pts); if (exact) right++;
      TRACK.interaction({ id: prefix + "_" + f.k, desc: f.label, choices: LB.choiceList(f), response: LB.letters(f, v), correct: LB.okLetters(f), result: exact ? "correct" : ok ? "neutral" : "incorrect", weight: each, ms: 0 });
    });
    return right;
  }

  /* ================= chapters ================= */
  const CH = {
    /* 1. Film opening: the problem, before any teaching */
    async opening() {
      view("scene"); setClock("05:40"); setStatus("", "214 · on the launch board");
      amb("apron", 0.3); setMusic(0.16);
      scene("apron", { kb: "in" });
      await wait(1300);
      await say("a1", { film: true });
      scene("kit", { kb: "in" }); amb("ops", 0.2);
      await say("a2", { film: true });
      scene("kit", { kb: "slot" });
      await say("a3", { film: true });
      await say("a4", { film: true });
      scene("apron", { kb: "out" }); amb("apron", 0.3);
      await say("a5", { film: true, gap: 900 });
      await card(TEXT.kicker, TEXT.title, "", 2600);
      return "brief";
    },

    /* 2. Objectives, then a poll that brings up what the learner already knows */
    async brief() {
      view("scene"); scene("kit", { kb: "out" }); dim(true); amb("ops", 0.18); setMusic(0.12);
      setClock("05:41"); setStatus("", "214 · on the launch board");
      card("By the end of this lesson", "You'll be able to", "", 0, "<ol>" + TEXT.objectives.map((o) => `<li>${escH(o)}</li>`).join("") + "</ol>");
      await say("o1", { hold: true });
      cardOff(); await wait(500);
      await say("o2", { gap: 150 });
      const t0 = performance.now();
      const o = await choose({ kind: "do", kicker: TEXT.poll.kicker, q: TEXT.poll.q, options: TEXT.poll.options });
      closeChoice();
      TRACK.interaction({ id: "poll", desc: TEXT.poll.q, choices: TEXT.poll.options, response: [o.id], correct: [], result: "neutral", weight: 0, ms: performance.now() - t0, type: "likert" });
      await say("o3");
      dim(false);
      return "decide";
    },

    /* 3. Two decisions. A wrong choice plays out, then rewinds. */
    async decide() {
      view("scene"); amb("ops", 0.24); setMusic(0.08);
      const atDesk = () => { scene("desk", { kb: "in" }); setClock("05:42"); setStatus("", "214 · on the launch board"); };
      atDesk();
      await wait(600);
      await say("b1");
      await say("b2", { gap: 150 });
      mStart("speak");
      const told = async () => { scene("sgt", { kb: "in" }); await say("b3"); setStatus("hold", "214 · ON HOLD"); sfx("chime", 0.3); };
      const d1 = await decision("d1", TEXT.d1, {
        kind: "do", bucket: "d1", pts: MAX.d1, medal: "speak", save,
        run: {
          a: async () => { setClock("05:43"); await told(); await say("b4"); },
          b: async () => { scene("bench", { kb: "in" }); setClock("05:54"); await say("bb1"); },
          c: async () => { scene("taxi_bad", { kb: "in" }); setClock("06:31"); setStatus("warn", "214 · taxiing"); amb("apron", 0.3); await say("bc1"); },
        },
        rewind: async () => { toast("Back to 05:42, at the line desk."); atDesk(); amb("ops", 0.24); await wait(1100); },
      });
      if (d1.id === "b") { setClock("05:55"); await told(); }
      scene("pilot", { kb: "in" });
      await say("b5");
      await say("b6", { gap: 200 });
      await decision("d2", TEXT.d2, {
        kind: "say", bucket: "d2", pts: MAX.d2, medal: "speak", save,
        run: {
          a: async () => { scene("pilot_ok", { kb: "in" }); await say("b7"); },
          b: async () => { await say("bd1"); scene("pilot_walk", { kb: "in" }); await say("bd2"); },
          c: async () => { scene("sgt"); toast("Sergeant Ross tells him about the socket and the hold.", "", 3000); await wait(2600); scene("pilot_ok", { kb: "in" }); await say("b7"); },
        },
        rewind: async () => { toast("Back to the moment he asked."); scene("pilot"); await wait(1100); },
      });
      await award("speak");
      scene("sgt", { kb: "in" });
      await say("b8");
      return "report";
    },

    /* 4. Software practice: watch the sergeant, then try it with guidance */
    async report() {
      view("sim"); scene("desk"); amb("ops", 0.16); setMusic(0); setClock("05:50"); setStatus("hold", "214 · ON HOLD");
      LB.reset("start"); LB.gate = () => false;
      await say("c1");
      /* Watch */
      let s = say("c2");
      await wait(1400);
      await cursorClick(LB.q("ac", "214"), () => LB.act("ac", "214"));
      await s;
      s = say("c3");
      await cursorClick(LB.q("wo", "WO-4471"), () => LB.act("wo", "WO-4471"));
      hideCursor();
      await wait(1500); ring(() => $('#lb [data-key="kit"]'));
      await wait(2200); ring(() => $('#lb [data-key="panel"]'));
      await s; await wait(500); ring(null);
      /* Try */
      await say("c4");
      const step = async (n, target, ok, hint) => {
        setTask({ label: `Try it · step ${n} of 3`, text: TEXT.tryTask[n - 1] });
        ring(target);
        LB.gate = (e) => (ok(e) ? true : (nudge(hint), sfx("err", 0.2), false));
        await lbUntil((e) => ok(e));
      };
      await step(1, () => LB.q("nav", "tools"), (e) => e.a === "nav" && e.v === "tools", "Tool control is in the menu on the left.");
      await step(2, () => LB.q("raise"), (e) => e.a === "raise", "Select “Raise missing tool report”.");
      setTask({ label: "Try it · step 3 of 3", text: TEXT.tryTask[2], buttons: [{ label: "Show me", fn: () => nudge(showNext(LB.RAISE, "raiseSubmit")) }] });
      ring(null);
      LB.gate = (e) => (["set", "toggle", "multi", "raiseSubmit"].includes(e.a) ? true : (nudge("Finish the report first."), false));
      for (;;) {
        const e = await lbUntil((x) => x.a === "raiseSubmit");
        ring(null);
        if (e.done) break;
        sfx("err", 0.3); nudge("Read the notes in red, fix those entries, then raise the report again.");
      }
      clearTask(); LB.gate = () => false; setClock("05:54"); sfx("chime", 0.4);
      toast("Report MT-0193 is open. 214 is on hold.", "good");
      await say("c5");
      save();
      /* the phone call that confirms where to look */
      view("scene"); scene("desk", { kb: "in" });
      await say("c6", { gap: 200 });
      sfx("ring", 0.4); callCard("Cpl Dan Novak", "Night shift · at home");
      await wait(1300);
      await say("c7");
      await say("c8");
      callCard(null);
      return "search";
    },

    /* 5. Search the aircraft: six stations on a real-time 3D model, in any order */
    async search() {
      view("3d"); amb("apron", 0.3); setMusic(0.07); setClock("05:58"); setStatus("hold", "214 · ON HOLD");
      if (AIR.ok) { AIR.reset(); AIR.snap("wide"); AIR.shift(0, true); AIR.flyTo({ tgt: [0, 1.3, 0], yaw: -1.7, pitch: 0.24, dist: 15.5 }, 16000); }
      else scene("apron");
      await say("e1");
      const done = new Set();
      drawStations(done);
      await say("e2", { gap: 200 });
      mStart("search");
      while (done.size < ST.length) {
        drawStations(done);
        AIR.ok && (AIR.orbit(true), AIR.shift(0));
        setTask({ label: `Search · ${done.size} of ${ST.length} stations done`, text: AIR.ok ? "Choose a station on the aircraft or in the list. Drag to look around." : "Choose a station from the list." });
        const id = await ui("station");
        const st = ST.find((x) => x.id === id), n = ST.indexOf(st) + 1;
        clearTask(); E.hideBar(); drawStations(done, id);
        AIR.ok && (AIR.orbit(false), AIR.shift(0.36));
        await fly(id);
        const fix = {
          lwing: () => AIR.show("rag", false), rwheel: () => AIR.show("bolt", false), cowl: () => AIR.latch(false),
        }[id];
        const run = {};
        st.options.forEach((o) => { if (o.v !== "bad" && fix) run[o.id] = async () => { fix(); sfx("skip", 0.3); await wait(900); }; });
        await decision("st_" + id, { kicker: `Station ${n} of ${ST.length} · ${st.n}`, q: "What do you do?", see: st.see, options: st.options.map(stOpt) },
          { kind: "do", bucket: "search", pts: MAX.search / ST.length, medal: "search", run, save });
        if (id === "tail") {
          AIR.ok && AIR.shift(0.12);
          AIR.panel(true); sfx("skip", 0.4);
          await wait(1500);
          await say("e3");
          await say("e4");
          AIR.socket(false); toast("Socket recovered, and back in its pocket in TK-07.", "good");
          await wait(1200);
        }
        done.add(id);
        AIR.ok && AIR.shift(0);
        await fly("wide", 1100);
      }
      strip.classList.remove("on"); pins.classList.remove("on"); AIR.ok && AIR.orbit(false);
      await say("e5");
      await award("search");
      return "record";
    },

    /* 6. Do: the same system, no coaching, scored on the first submit */
    async record() {
      view("sim"); scene("desk"); amb("ops", 0.16); setMusic(0); setClock("06:12"); setStatus("hold", "214 · ON HOLD");
      LB.reset("raised"); LB.gate = null;
      await say("f1");
      mStart("record");
      const hint = () => {
        hintUsed("record");
        const v = LB.state().view;
        if (v === "close") nudge(showNext(LB.CLOSE, "closeSubmit"));
        else if (v === "report") { ring(() => LB.q("found")); nudge("Select “Record tool found”."); }
        else if (v === "tools") { ring(() => LB.q("rep")); nudge("Open report MT-0193."); }
        else { ring(() => LB.q("nav", "tools")); nudge("The report is under Tool control."); }
      };
      setTask({ label: "Your turn · scored on your first submit", text: TEXT.doTask, buttons: [{ label: "Show me", fn: hint }] });
      const off = LB.on(() => ring(null));
      let scored = false;
      for (;;) {
        const e = await lbUntil((x) => x.a === "closeSubmit");
        if (!scored) { scored = true; const right = recordForm("close", LB.CLOSE, e, MAX.record / LB.CLOSE.length, "record"); if (right < LB.CLOSE.length) slip("record"); save(); }
        if (e.done) break;
        sfx("err", 0.3); nudge("Read the notes in red, fix those entries, then close the report again.");
      }
      off(); clearTask(); ring(null); LB.gate = () => false; setClock("06:19"); sfx("chime", 0.4);
      toast("Report MT-0193 is closed.", "good");
      await say("f2");
      LB.lift(); setStatus("ok", "214 · serviceable"); setClock("06:21"); sfx("chime", 0.4);
      await wait(1800);
      await award("record");
      return "walk";
    },

    /* 7. FOD walk: 90 seconds, six things that don't belong */
    async walk() {
      const W = TEXT.walk;
      view("3d"); amb("apron", 0.3); setMusic(0.1); setClock("06:40"); setStatus("ok", "214 · serviceable");
      if (AIR.ok) { AIR.reset(); AIR.show("rag", false); AIR.show("bolt", false); AIR.latch(false); AIR.walkItems(true); AIR.snap("wide"); AIR.shift(0, true); }
      else scene("apron");
      await say("h1");
      mStart("walk");
      const ZONE = { nose: ["washer", "ext", "chocks"], left: ["cover", "tie", "cart", "cap", "cone"], tail: ["cone", "pen"], right: ["chocks", "wire", "cone", "glove"] };
      const found = new Set(); let left = 90, wrong = 0, zone = "nose", over = false;
      const hudT = $("#walkTimer"), list = $("#walkList");
      const drawHud = () => { hudT.textContent = `${Math.floor(left / 60)}:${String(Math.max(0, left) % 60).padStart(2, "0")}`; hudT.classList.toggle("low", left <= 15); $("#walkFound").textContent = found.size; };
      const drawList = () => {
        list.innerHTML = `<h3>From here you can see</h3>` + ZONE[zone].map((id) => `<button data-id="${id}" ${found.has(id) ? "disabled" : ""}>${escH(W.find[id] || W.leave[id])}</button>`).join("");
        list.querySelectorAll("button").forEach((b) => (b.onclick = () => take(W.find[b.dataset.id] ? "find" : "leave", b.dataset.id)));
      };
      const drawZones = () => {
        strip.innerHTML = "";
        W.views.forEach(([id, label]) => { const c = document.createElement("button"); c.className = "chipbtn" + (zone === id ? " cur" : ""); c.textContent = label; c.onclick = () => { zone = id; drawZones(); drawList(); AIR.ok && AIR.flyTo("walk_" + id, E.P.rm ? 60 : 900); }; strip.appendChild(c); });
        strip.classList.add("on");
      };
      function take(kind, id) {
        if (over || E.paused) return;
        if (kind === "find") {
          if (found.has(id)) return;
          found.add(id); AIR.ok && AIR.show("fod_" + id, false); sfx("chime", 0.35); toast(`Bagged: ${W.find[id].toLowerCase()}.`, "good", 1600);
          drawList(); drawHud();
          if (found.size === 6) end();
        } else { wrong++; left = Math.max(0, left - 5); sfx("err", 0.3); toast(`${W.leave[id]}: ${W.belongs.charAt(0).toLowerCase() + W.belongs.slice(1)}`, "bad", 2000); drawHud(); if (left <= 0) end(); }
      }
      let stopTick = null;
      const tick = () => { stopTick = after(1000, () => { if (over) return; left--; drawHud(); if (left <= 0) end(); else tick(); }); };
      function end() { if (over) return; over = true; stopTick && stopTick(); signal("walkEnd"); }
      /* a click that isn't a drag picks whatever is under the pointer */
      let down = null;
      const onDown = (e) => (down = { x: e.clientX, y: e.clientY });
      const onUp = (e) => { if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) return; const p = E.toStage(e.clientX, e.clientY), hit = AIR.pick(p.x, p.y); if (hit) take(hit.kind, hit.id); };
      canvas.addEventListener("pointerdown", onDown); canvas.addEventListener("pointerup", onUp);
      try {
        drawZones(); drawList(); drawHud();
        $("#walkHud").classList.add("on"); list.classList.add("on");
        AIR.ok && (AIR.orbit(true), AIR.flyTo("walk_nose", 1200));
        setTask({ label: "FOD walk · 90 seconds", text: AIR.ok ? W.task : "Go round the four views. From each list, bag only what doesn't belong on the stand.", buttons: [{ label: "I've finished", fn: end }] });
        tick();
        await ui("walkEnd");
      } finally { over = true; stopTick && stopTick(); canvas.removeEventListener("pointerdown", onDown); canvas.removeEventListener("pointerup", onUp); }
      clearTask(); strip.classList.remove("on"); list.classList.remove("on"); AIR.ok && (AIR.orbit(false), AIR.walkItems(false), AIR.flyTo("wide", 1500));
      const pts = Math.round((MAX.walk * found.size) / 6);
      addPts("walk", pts);
      TRACK.interaction({ id: "walk", desc: "FOD walk: find the six items that don't belong on the stand.", choices: Object.entries(W.find).map(([id, label], i) => ({ id: "abcdef"[i], label })), response: Object.keys(W.find).map((id, i) => (found.has(id) ? "abcdef"[i] : "")).filter(Boolean), correct: [..."abcdef"],
        result: found.size === 6 ? "correct" : "incorrect", weight: MAX.walk, ms: (90 - left) * 1000 });
      save();
      toast(found.size === 6 ? `All six, with ${left} seconds to spare.` : `${found.size} of 6 found. The rest are bagged on the second pass.`, found.size === 6 ? "good" : "", 3200);
      await wait(1600);
      $("#walkHud").classList.remove("on");
      await say("h2");
      await award("walk", found.size === 6 && !wrong ? "gold" : found.size >= 4 ? "silver" : null);
      return "sendoff";
    },

    /* 8. Send-off: the payoff, as a 3D animation */
    async sendoff() {
      view("3d"); amb("apron", 0.3); setMusic(0.2); setClock("06:50"); setStatus("ok", "214 · released");
      if (AIR.ok) { AIR.reset(); AIR.show("rag", false); AIR.show("bolt", false); AIR.latch(false); AIR.snap("release"); AIR.shift(0.1, true); AIR.flyTo({ tgt: [0.8, 1.4, 0], yaw: -0.95, pitch: 0.13, dist: 11 }, 9000); }
      else scene("apron", { kb: "in" });
      const s = say("g1");
      await wait(4200); AIR.show("cover", false); AIR.show("streamer", false); sfx("skip", 0.3);
      await wait(1900); AIR.show("chocks", false); sfx("skip", 0.3);
      await s;
      AIR.prop(900); loopSfx("engine", 0.42);
      await wait(1800);
      callCard("Capt Tunde Bello", "On the radio · aircraft 214");
      await say("g2");
      callCard(null);
      setClock("06:52");
      if (AIR.ok) { AIR.track([0.8, 1.4, 0]); AIR.move({ x: 16 }, 7000).then(() => AIR.move({ x: 60, z: -14, yaw: 0.45 }, 9000)); }
      else scene("taxi_bad", { kb: "in" });
      await wait(1500);
      await say("g3", { gap: 1800 });
      loopSfx(null);
      save();
      return "transfer";
    },

    /* 9. Two weeks later: a new case, new data, nobody coaching */
    async transfer() {
      view("scene"); amb("ops", 0.2); setMusic(0.06); dim(false);
      scene("wrench", { kb: "in" }); setClock("15:40"); setStatus("", "212 · 214 · 217 serviceable");
      await card("Two weeks later", "15:40", "End of your shift", 2200);
      scene("wrench", { kb: "wrench" });
      await say("t1");
      view("sim"); LB.load(2); LB.gate = null; setMusic(0);
      await say("t2");
      mStart("transfer");
      let helped = 0;
      const stuck = () => {
        hintUsed("transfer"); helped++;
        const v = LB.state().view;
        if (v === "raise") { nudge(helped < 2 ? "Hold every aircraft the kit was used on since its last complete check. The kit history shows that." : showNext(LB.RAISE, "raiseSubmit")); return; }
        if (helped === 1) { nudge("Start with the kit's history: Tool control, then History for TK-07."); ring(() => LB.q("nav", "tools") ); }
        else { nudge("When you know which job came after the last complete check, raise the report from Tool control."); ring(() => LB.q("raise") || LB.q("nav", "tools")); }
      };
      setTask({ label: "On your own · scored on your first submit", text: TEXT.transferTask, buttons: [{ label: "I'm stuck", fn: stuck }] });
      const off = LB.on(() => ring(null));
      let scored = false, last = null;
      for (;;) {
        const e = await lbUntil((x) => x.a === "raiseSubmit");
        if (!scored) { scored = true; const right = recordForm("transfer", LB.RAISE, e, MAX.tform / LB.RAISE.length, "tform"); if (right < LB.RAISE.length) slip("transfer"); save(); }
        last = e;
        if (e.done) break;
        sfx("err", 0.3); nudge("Read the notes in red, fix those entries, then raise the report again.");
      }
      off(); clearTask(); ring(null); LB.gate = () => false; setClock("15:46"); sfx("chime", 0.4);
      const both = (last.form.hold || []).includes("212");
      setStatus("hold", both ? "212 and 217 · ON HOLD" : "217 · ON HOLD");
      toast(both ? TEXT.t_hold_alt : "Report MT-0207 is open. 217 is on hold, and 212 still makes its 16:00 launch.", both ? "" : "good", 5200);
      await wait(both ? 5400 : 3600);
      view("scene"); scene("desk", { kb: "in" });
      const tq = Object.assign({}, TEXT.tq, both ? { kicker: "212 and 217 are on hold" } : {});
      await decision("tq", tq, { kind: "do", bucket: "tq", pts: MAX.tq, medal: "transfer", save });
      scene("sgt", { kb: "in" }); setClock("16:05"); setStatus("ok", "217 · serviceable");
      await say("t3");
      await award("transfer");
      return "debrief";
    },

    /* 10. Debrief: results, what to do on the line, the learner's say, and what the LMS was told */
    async debrief() {
      view("scene"); scene("apron", { kb: "out" }); dim(true); amb("apron", 0.14); setMusic(0.14);
      setClock("16:10"); setStatus("ok", "All tools accounted for");
      const score = total(), passed = score >= 80;
      TRACK.score(score); TRACK.complete(score, passed);
      TRACK.progress({ ch: "debrief", R }, 1);
      drawDebrief(score, passed);
      $("#debrief").classList.add("on");
      await say("z1");
      await guard(() => {});
    },
  };

  /* ---------------- debrief screen ---------------- */
  function drawDebrief(score, passed) {
    const rows = [
      ["speak", "Chapter 3", (R.pts.d1 || 0) + (R.pts.d2 || 0), MAX.d1 + MAX.d2],
      ["search", "Chapter 5", R.pts.search || 0, MAX.search],
      ["record", "Chapter 6", R.pts.record || 0, MAX.record],
      ["walk", "Chapter 7", R.pts.walk || 0, MAX.walk],
      ["transfer", "Chapter 9", (R.pts.tform || 0) + (R.pts.tq || 0), MAX.tform + MAX.tq],
    ];
    const el = $("#debrief"), S = TEXT.survey;
    el.innerHTML = `<div class="head"><h2>${passed ? "Every tool accounted for" : "Debrief"}</h2>
        <div class="scorebox ${passed ? "pass" : "fail"}"><b>${score}%</b><span>${passed ? "Passed" : "Not yet passed"} · pass mark 80 · first attempts count</span></div></div>
      <div class="tabs" role="tablist">${["Your results", "On the line", "Your say", "What the LMS recorded"].map((t, i) => `<button role="tab" id="tab${i}" aria-controls="pane${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${t}</button>`).join("")}</div>
      <div class="tabpane on" id="pane0" role="tabpanel" aria-labelledby="tab0">${rows.map(([k, where, got, max]) => { const g = R.medals[k]; return `<div class="mrow"><div class="m ${g || "none"}">${g ? (g === "gold" ? "G" : "S") : "–"}</div><h3>${escH(TEXT.medals[k][0])}</h3><p>${escH(TEXT.medals[k][1])} · ${where}${g ? ` · ${g === "gold" ? "Gold: right first time, no help" : "Silver: got there with a slip or a hint"}` : ""}</p><div class="pts">${Math.round(got)} / ${max}</div></div>`; }).join("")}</div>
      <div class="tabpane" id="pane1" role="tabpanel" aria-labelledby="tab1"><div class="take"><div class="box"><h3>Three things to take to your next shift</h3><ul>
          <li>A missing tool is reported the moment you notice it. The search comes second.</li><li>The record tells you where to look first: the last job, the kit, the panel.</li><li>The report closes only when every pocket is full and someone else has checked.</li></ul>
          <p style="margin-top:12px"><button class="btn" id="jobAid">Open the one-page job aid</button></p></div>
        <div class="box"><h3>For your supervisor, in the next 30 days</h3><ul><li>Watch one start-of-shift kit check, pocket by pocket</li><li>Ask: “A tool is missing. Who do you tell, and what gets held?”</li><li>Review one closed missing-tool report with the technician</li></ul>
          <p style="color:var(--mute);font-size:17px;margin-top:10px">The checklist is on the job aid. It's how the unit finds out whether the training changed what happens on the line.</p></div></div></div>
      <div class="tabpane survey" id="pane2" role="tabpanel" aria-labelledby="tab2"><p style="font-size:20px;margin:0 0 6px">${escH(S.intro)}</p><div class="ends"><span>1 = ${S.scale[0]}</span><span>5 = ${S.scale[4]}</span></div>
        ${S.items.map(([id, q]) => `<div class="q"><span id="q_${id}">${escH(q)}</span><div class="likert" role="radiogroup" aria-labelledby="q_${id}">${[1, 2, 3, 4, 5].map((n) => `<button role="radio" aria-checked="${R.survey[id] === n}" aria-label="${n}: ${S.scale[n - 1]}" data-q="${id}" data-n="${n}">${n}</button>`).join("")}</div></div>`).join("")}
        <p id="surveyThanks" style="font-size:19px;color:var(--ok);min-height:26px" aria-live="polite"></p></div>
      <div class="tabpane" id="pane3" role="tabpanel" aria-labelledby="tab3"><div class="lms-top">Reporting to: <b>${escH(TRACK.label())}</b><span id="lmsCount"></span></div><div class="lms-log" tabindex="0" aria-label="Record of calls to the LMS"><table><tbody id="lmsRows"></tbody></table></div></div>
      <div class="dfoot"><span class="sp">${escH(TEXT.disclaimer)}</span><button class="btn" id="againBtn">Start again</button><button class="btn" id="dAbout">About this sample</button></div>`;
    const tabs = [...el.querySelectorAll('[role="tab"]')];
    const pick = (i) => { tabs.forEach((t, j) => { t.setAttribute("aria-selected", i === j); t.tabIndex = i === j ? 0 : -1; $("#pane" + j).classList.toggle("on", i === j); }); if (i === 3) drawLog(); };
    tabs.forEach((t, i) => { t.onclick = () => pick(i); t.onkeydown = (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const n = (i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length; pick(n); tabs[n].focus(); } }; });
    el.querySelectorAll(".likert button").forEach((b) => (b.onclick = () => {
      const id = b.dataset.q, n = +b.dataset.n; R.survey[id] = n;
      el.querySelectorAll(`.likert button[data-q="${id}"]`).forEach((x) => x.setAttribute("aria-checked", x === b));
      const q = TEXT.survey.items.find((x) => x[0] === id)[1];
      TRACK.interaction({ id: "survey_" + id, desc: q, choices: S.scale.map((label, i) => ({ id: String(i + 1), label })), response: [String(n)], correct: [], result: "neutral", weight: 0, ms: 0, type: "likert" });
      TRACK.progress({ ch: "debrief", R }, 1);
      if (Object.keys(R.survey).length === S.items.length) $("#surveyThanks").textContent = "Thanks. That's been recorded.";
    }));
    $("#jobAid").onclick = () => window.open("job-aid.html", "_blank", "noopener");
    $("#dAbout").onclick = () => E.drawer("#about", true);
    $("#againBtn").onclick = () => { TRACK.reset(); for (const k of ["pts", "medals", "survey"]) for (const j in R[k]) delete R[k][j]; E.drawTray(); E.begin("opening"); };
  }
  function drawLog() {
    const body = $("#lmsRows"); if (!body) return;
    const t0 = TRACK.log.length ? TRACK.log[0].t : 0;
    body.innerHTML = TRACK.log.map((e) => `<tr class="${e.api === "xapi" ? "x" : ""}${e.err && e.err !== "0" ? " e" : ""}"><td>+${((e.t - t0) / 1000).toFixed(1)}s</td><td>${escH(e.api === "xapi" ? "xAPI " + e.fn : e.fn)}</td><td>${escH(e.arg || "")}</td><td>${escH(String(e.val == null ? "" : e.val)).slice(0, 150)}</td><td>${escH(e.ret || "")}</td></tr>`).join("");
    $("#lmsCount").textContent = ` · ${TRACK.log.length} calls this session`;
    const box = body.closest(".lms-log"); box.scrollTop = box.scrollHeight;
  }
  TRACK.on(() => { if ($("#pane3") && $("#pane3").classList.contains("on")) drawLog(); });

  E.chapters(CH, (id) => { const c = CHS.find((x) => x[0] === id); TRACK.chapter(id, c ? c[1] : id); if (id !== "debrief") save(); });
  window.addEventListener("error", (e) => console.error("lesson error:", e.message));
})();
