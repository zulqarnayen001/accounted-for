/* track.js: one small tracking layer for the lesson.
   - Finds a SCORM 2004 API (API_1484_11) or a SCORM 1.2 API (API) in the parent or opener windows.
   - With no LMS it runs in preview: progress is kept in localStorage so resume can still be tried.
   - Builds an xAPI statement for every tracked event. Statements are sent only when the launch URL
     carries an LRS endpoint (?endpoint=...&auth=...&actor=...); otherwise they are kept for the debrief panel.
   Every call and its result is logged, and the debrief shows that log to the learner or reviewer.
   Public API: window.TRACK */
(function () {
  "use strict";
  const KEY = "accounted_for_sample_v1";
  const ACTIVITY = "https://zulqarnayen.com/xapi/accounted-for"; /* activity IRI: set to the client's own before deployment */
  const log = [], subs = [];
  const emit = (e) => { e.t = Date.now(); log.push(e); subs.forEach((f) => { try { f(e); } catch (x) {} }); };

  function find(name) {
    const walk = (w) => { let n = 0; try { while (w && n++ < 12) { if (w[name]) return w[name]; if (w.parent === w) break; w = w.parent; } } catch (e) {} return null; };
    /* the LMS may hold the API in a parent frame, in the window that opened this one, or in the window that opened the frameset */
    let top = null; try { top = window.top.opener; } catch (e) {}
    return walk(window.parent !== window ? window.parent : null) || walk(window.opener) || walk(top);
  }

  let api = null, mode = "preview", open = false, done = false, nInt = 0, learner = null, closed = false;
  const t0 = Date.now();
  const F = { scorm12: { init: "LMSInitialize", get: "LMSGetValue", set: "LMSSetValue", commit: "LMSCommit", fin: "LMSFinish", err: "LMSGetLastError" },
    scorm2004: { init: "Initialize", get: "GetValue", set: "SetValue", commit: "Commit", fin: "Terminate", err: "GetLastError" } };
  function call(kind, a, b) {
    const fn = F[mode][kind];
    let ret = "", err = "0";
    try { ret = b === undefined ? api[fn](a) : api[fn](a, b); err = String(api[F[mode].err]()); } catch (e) { ret = "false"; err = "script: " + e.message; }
    emit({ api: mode, fn, arg: a, val: b, ret: String(ret), err });
    return String(ret);
  }
  const get = (k) => (mode === "preview" ? "" : call("get", k));
  function set(k, v) {
    if (mode === "preview") { emit({ api: "preview", fn: "set", arg: k, val: String(v), ret: "true", err: "0" }); return; }
    if (!open) return; /* never write to a session that didn't start or has ended */
    call("set", k, String(v));
  }
  const commit = () => { if (mode !== "preview" && open) call("commit", ""); };

  /* time formats */
  const p2 = (n) => String(n).padStart(2, "0");
  const span12 = (ms) => { const s = Math.round((ms || 0) / 10) / 100; return `${p2(Math.floor(s / 3600))}:${p2(Math.floor(s / 60) % 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`; };
  const span2004 = (ms) => { const s = Math.round((ms || 0) / 10) / 100; return `PT${Math.floor(s / 3600)}H${Math.floor(s / 60) % 60}M${(s % 60).toFixed(2)}S`; };
  const clock12 = (d) => `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
  const iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}T${clock12(d)}`;

  /* ---------------- xAPI ---------------- */
  const X = { statements: [], cfg: null };
  const qs = new URLSearchParams(location.search);
  if (qs.get("endpoint")) {
    let actor = null;
    try { actor = JSON.parse(qs.get("actor")); } catch (e) {}
    X.cfg = { endpoint: qs.get("endpoint").replace(/\/?$/, "/"), auth: qs.get("auth") || "", actor, registration: qs.get("registration") || undefined };
  }
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
  function actor() {
    if (X.cfg && X.cfg.actor) return X.cfg.actor;
    if (learner && learner.id) return { objectType: "Agent", name: learner.name || learner.id, account: { homePage: location.origin, name: learner.id } };
    return { objectType: "Agent", name: "Preview learner", account: { homePage: "https://example.org", name: "preview" } };
  }
  function xapi(verb, o = {}) {
    const def = { name: { "en-CA": o.name || "Accounted For: flight-line tool control (sample lesson)" }, type: o.id ? (o.choices ? "http://adlnet.gov/expapi/activities/cmi.interaction" : "http://adlnet.gov/expapi/activities/module") : "http://adlnet.gov/expapi/activities/lesson" };
    if (o.choices) { def.interactionType = "choice"; def.correctResponsesPattern = [o.correct]; def.choices = o.choices.map((c) => ({ id: c.id, description: { "en-CA": c.label } })); }
    const st = { id: uuid(), timestamp: new Date().toISOString(), actor: actor(),
      verb: { id: "http://adlnet.gov/expapi/verbs/" + verb, display: { "en-CA": verb } },
      object: { objectType: "Activity", id: ACTIVITY + (o.id ? "/" + o.id : ""), definition: def },
      context: { language: "en-CA", platform: "Accounted For sample lesson" } };
    if (o.id) st.context.contextActivities = { parent: [{ id: ACTIVITY }] };
    if (X.cfg && X.cfg.registration) st.context.registration = X.cfg.registration;
    if (o.result) st.result = o.result;
    X.statements.push(st);
    const brief = o.result ? [o.result.response, o.result.success === true ? "success" : o.result.success === false ? "not yet" : "", o.result.score ? "score " + o.result.score.scaled : ""].filter(Boolean).join(", ") : "";
    emit({ api: "xapi", fn: verb, arg: o.id || "lesson", val: brief, ret: X.cfg ? "sending" : "held", err: "0" });
    if (X.cfg) {
      const h = { "Content-Type": "application/json", "X-Experience-API-Version": "1.0.3" };
      if (X.cfg.auth) h.Authorization = X.cfg.auth;
      fetch(X.cfg.endpoint + "statements", { method: "POST", headers: h, body: JSON.stringify(st), keepalive: true })
        .then((r) => emit({ api: "xapi", fn: "LRS reply", arg: verb + " " + (o.id || "lesson"), val: "", ret: String(r.status), err: r.ok ? "0" : String(r.status) }))
        .catch((e) => emit({ api: "xapi", fn: "LRS reply", arg: verb, val: "", ret: "no reply", err: e.message }));
    }
  }

  /* ---------------- public ---------------- */
  const T = {
    mode: "preview", log, saved: null, xapi: X,
    on(f) { subs.push(f); },
    label() { return mode === "scorm2004" ? "SCORM 2004 (4th Edition)" : mode === "scorm12" ? "SCORM 1.2" : "Preview (no LMS found)"; },
    init() {
      const a2 = find("API_1484_11"), a1 = find("API");
      if (a2) { api = a2; mode = "scorm2004"; } else if (a1) { api = a1; mode = "scorm12"; }
      T.mode = mode;
      let raw = "";
      if (mode !== "preview") {
        open = call("init", "") === "true";
        if (!open) { api = null; mode = T.mode = "preview"; emit({ api: "preview", fn: "init", arg: "The LMS refused to start a session. Progress is kept in this browser only.", val: "", ret: "true", err: "0" }); }
      }
      if (mode !== "preview") {
        if (mode === "scorm2004") {
          learner = { id: get("cmi.learner_id"), name: get("cmi.learner_name") };
          const cs = get("cmi.completion_status");
          if (cs !== "completed") set("cmi.completion_status", "incomplete");
          if (get("cmi.entry") === "resume") raw = get("cmi.suspend_data"); /* on a first launch there is nothing to read, and asking is an error */
          nInt = parseInt(get("cmi.interactions._count"), 10) || 0;
          set("cmi.score.min", 0); set("cmi.score.max", 100);
        } else {
          learner = { id: get("cmi.core.student_id"), name: get("cmi.core.student_name") };
          const ls = get("cmi.core.lesson_status");
          if (ls === "not attempted" || ls === "") set("cmi.core.lesson_status", "incomplete");
          raw = get("cmi.suspend_data");
          nInt = parseInt(get("cmi.interactions._count"), 10) || 0;
        }
        commit();
      } else {
        try { raw = localStorage.getItem(KEY) || ""; } catch (e) {}
        emit({ api: "preview", fn: "init", arg: "No LMS API found. Progress is kept in this browser only.", val: "", ret: "true", err: "0" });
      }
      try { T.saved = raw ? JSON.parse(raw) : null; } catch (e) { T.saved = null; }
      xapi("initialized");
      return T.saved;
    },
    /* bookmark and state: called at every chapter start and after every scored answer */
    progress(state, measure) {
      const s = JSON.stringify(state);
      if (mode === "preview") { try { localStorage.setItem(KEY, s); } catch (e) {} emit({ api: "preview", fn: "set", arg: "suspend_data", val: s.length + " characters, chapter " + state.ch, ret: "true", err: "0" }); return; }
      set(mode === "scorm12" ? "cmi.core.lesson_location" : "cmi.location", state.ch);
      set("cmi.suspend_data", s);
      if (mode === "scorm2004" && measure != null) set("cmi.progress_measure", measure.toFixed(2));
      commit();
    },
    chapter(id, name) { xapi("progressed", { id: "chapter/" + id, name }); },
    /* o: { id, desc, choices:[{id,label}], response:[ids], correct:[ids], result:"correct"|"incorrect"|"neutral", weight, ms } */
    interaction(o) {
      const p = `cmi.interactions.${nInt}.`;
      if (mode === "scorm12") {
        set(p + "id", o.id); set(p + "type", o.type || "choice"); set(p + "time", clock12(new Date()));
        if (o.correct.length) set(p + "correct_responses.0.pattern", o.correct.join(",")); set(p + "weighting", o.weight);
        if (o.response.length) set(p + "student_response", o.response.join(",")); set(p + "result", o.result === "incorrect" ? "wrong" : o.result); set(p + "latency", span12(o.ms));
        nInt++;
      } else if (mode === "scorm2004") {
        set(p + "id", o.id); set(p + "type", o.type || "choice"); set(p + "timestamp", iso(new Date()));
        if (o.correct.length) set(p + "correct_responses.0.pattern", o.correct.join("[,]")); set(p + "weighting", o.weight);
        if (o.response.length) set(p + "learner_response", o.response.join("[,]")); set(p + "result", o.result); set(p + "latency", span2004(o.ms)); set(p + "description", String(o.desc).slice(0, 250));
        nInt++;
      } else {
        emit({ api: "preview", fn: "interaction", arg: o.id, val: o.response.join(",") + " → " + o.result, ret: "true", err: "0" });
      }
      xapi("answered", { id: o.id, name: o.desc, choices: o.choices, correct: o.correct.join("[,]"),
        result: { response: o.response.join("[,]"), success: o.result === "correct" ? true : o.result === "incorrect" ? false : undefined, duration: span2004(o.ms) } });
      commit();
    },
    score(raw) {
      if (mode === "scorm12") { set("cmi.core.score.raw", raw); set("cmi.core.score.min", 0); set("cmi.core.score.max", 100); }
      else if (mode === "scorm2004") { set("cmi.score.raw", raw); set("cmi.score.scaled", (raw / 100).toFixed(2)); }
    },
    complete(raw, passed) {
      done = true;
      T.score(raw);
      if (mode === "scorm12") set("cmi.core.lesson_status", passed ? "passed" : "failed");
      else if (mode === "scorm2004") { set("cmi.completion_status", "completed"); set("cmi.success_status", passed ? "passed" : "failed"); set("cmi.progress_measure", "1"); }
      else emit({ api: "preview", fn: "complete", arg: "score " + raw + " of 100", val: passed ? "passed" : "not passed", ret: "true", err: "0" });
      commit();
      xapi(passed ? "passed" : "failed", { result: { score: { scaled: +(raw / 100).toFixed(2), raw, min: 0, max: 100 }, success: passed, completion: true, duration: span2004(Date.now() - t0) } });
    },
    reset() { done = false; try { localStorage.removeItem(KEY); } catch (e) {} T.saved = null; },
    /* leaving the page: session time, exit mode, commit, finish. Suspend unless the lesson is complete, so the LMS resumes it. */
    exit() {
      if (closed) return; closed = true;
      const ms = Date.now() - t0;
      if (mode === "scorm12" && open) { set("cmi.core.session_time", span12(ms)); set("cmi.core.exit", done ? "" : "suspend"); call("commit", ""); call("fin", ""); open = false; }
      else if (mode === "scorm2004" && open) { set("cmi.session_time", span2004(ms)); set("cmi.exit", done ? "normal" : "suspend"); call("commit", ""); call("fin", ""); open = false; }
      xapi("terminated", { result: { duration: span2004(ms) } });
    },
  };
  addEventListener("pagehide", () => T.exit());
  addEventListener("beforeunload", () => T.exit());
  window.TRACK = T;
})();
