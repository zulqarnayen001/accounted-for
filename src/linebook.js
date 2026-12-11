/* linebook.js: "Linebook", a fictional maintenance record system used for the software practice.
   It is a small state machine: every click is an action, the screen is redrawn from state, and the lesson
   script listens to the actions. Forms are checked when they are submitted, the way a real system does it,
   and every wrong entry gets its own message. Public API: window.LB */
(function () {
  "use strict";
  const WO_OLD = { id: "WO-4471", ac: "214", title: "Elevator trim actuator: 50-hour inspection", by: "Cpl D. Novak", kit: "TK-07", panel: "Tail access panel 4L", notes: "Actuator bracket bolts checked and torqued. Panel 4L closed at 23:35." };
  const CASES = {
    /* Case 1: the missing socket (Watch, Try, Do) */
    1: {
      clock: "05:52", rep: { id: "MT-0193", raised: "05:54", tool: "10 mm socket, 3/8 drive", last: "WO-4471, aircraft 214, tail access panel 4L" },
      AC: [{ id: "212", next: "07:15", status: "ok" }, { id: "214", next: "06:30", status: "ok" }, { id: "217", next: "Not scheduled", status: "mx" }],
      WO: [
        Object.assign({ closed: "Yesterday, 23:40" }, WO_OLD),
        { id: "WO-4468", ac: "214", title: "Nose wheel tire pressure check", closed: "2 days ago, 14:10", by: "Cpl A. Singh", kit: "TK-05", panel: "None opened", notes: "Pressure within limits." },
        { id: "WO-4459", ac: "214", title: "Battery condition check", closed: "4 days ago, 09:25", by: "Cpl D. Novak", kit: "TK-09", panel: "Battery bay door", notes: "Voltage within limits." },
      ],
      KITS: [{ id: "TK-05", with: "Stores", state: "Complete at last check" }, { id: "TK-07", with: "You (day shift)", state: "1 tool missing at 05:40 check", bad: true }, { id: "TK-09", with: "Stores", state: "Complete at last check" }],
      HIST: { "TK-07": [["Yesterday, 19:10", "Start-of-shift check (night)", "Complete"], ["Yesterday, 21:30 to 23:40", "Signed out to WO-4471, aircraft 214", ""], ["Yesterday, 23:45", "Returned to stores", "No check recorded"], ["Today, 05:40", "Start-of-shift check (day)", "1 tool missing: 10 mm socket"]] },
      RAISE: [
        { k: "kit", col: 0, label: "Toolkit", o: [["a", "TK-05", "TK-05"], ["b", "TK-07", "TK-07"], ["c", "TK-09", "TK-09"]], ok: "TK-07",
          msg: { "": "Choose the kit the tool is missing from.", "*": "Your kit is TK-07. The other two were complete at their last check." } },
        { k: "tool", col: 0, label: "Missing tool", rows: true, o: [["a", "w10", "10 mm combination wrench"], ["b", "s13", "13 mm socket, 3/8 drive"], ["c", "s10", "10 mm socket, 3/8 drive"]], ok: "s10",
          msg: { "": "Choose the missing tool.", "*": "The empty pocket is the 10 mm socket." } },
        { k: "wo", col: 1, label: "Last job this kit was used on", rows: true, o: [["a", "WO-4471", "WO-4471 · Aircraft 214 · Elevator trim actuator · Yesterday, 23:40"], ["b", "WO-4468", "WO-4468 · Aircraft 214 · Nose wheel tire pressure · 2 days ago"], ["c", "WO-4459", "WO-4459 · Aircraft 214 · Battery condition check · 4 days ago"]], ok: "WO-4471",
          msg: { "": "Choose the last job the kit was used on.", "WO-4468": "That job used TK-05, two days ago. TK-07 was last out on WO-4471.", "WO-4459": "That job used TK-09, four days ago. TK-07 was last out on WO-4471." } },
        { k: "hold", col: 1, label: "Aircraft affected", check: "Hold aircraft 214 until this report is closed", ok: true,
          msg: { "*": "Tick the hold. A missing tool report holds every aircraft the kit was used on until it's closed." } },
      ],
    },
    /* Case 2, two weeks later: the missing wrench (transfer, no coaching). The answer has to be read from the kit history. */
    2: {
      clock: "15:44", rep: { id: "MT-0207", raised: "15:46", tool: "8 mm combination wrench", last: "WO-4507, aircraft 217, battery bay door" },
      AC: [{ id: "212", next: "16:00", status: "ok" }, { id: "214", next: "Tomorrow, 06:30", status: "ok" }, { id: "217", next: "16:30", status: "ok" }],
      WO: [
        { id: "WO-4507", ac: "217", title: "Battery replacement", closed: "Today, 15:10", by: "You", kit: "TK-07", panel: "Battery bay door", notes: "Battery replaced and terminals torqued. Bay door closed at 15:05." },
        { id: "WO-4502", ac: "212", title: "Nose gear door hinge lubrication", closed: "Today, 10:40", by: "You", kit: "TK-07", panel: "None opened", notes: "Hinges cleaned and lubricated." },
        Object.assign({ closed: "14 days ago, 23:40" }, WO_OLD),
      ],
      KITS: [{ id: "TK-05", with: "Stores", state: "Complete at last check" }, { id: "TK-07", with: "You (day shift)", state: "1 tool missing at 15:40 check", bad: true }, { id: "TK-09", with: "Stores", state: "Complete at last check" }],
      HIST: { "TK-07": [["Today, 07:10", "Start-of-shift check", "Complete"], ["Today, 08:30 to 10:40", "Signed out to WO-4502, aircraft 212", ""], ["Today, 12:05", "Midday check", "Complete"], ["Today, 13:20 to 15:10", "Signed out to WO-4507, aircraft 217", ""], ["Today, 15:40", "End-of-shift check", "1 tool missing: 8 mm combination wrench"]] },
      RAISE: [
        { k: "kit", col: 0, label: "Toolkit", o: [["a", "TK-05", "TK-05"], ["b", "TK-07", "TK-07"], ["c", "TK-09", "TK-09"]], ok: "TK-07",
          msg: { "": "Choose the kit the tool is missing from.", "*": "Your kit is TK-07. The other two were complete at their last check." } },
        { k: "tool", col: 0, label: "Missing tool", rows: true, o: [["a", "s8", "8 mm socket, 3/8 drive"], ["b", "w8", "8 mm combination wrench"], ["c", "w10", "10 mm combination wrench"]], ok: "w8",
          msg: { "": "Choose the missing tool.", "*": "The empty pocket is the 8 mm combination wrench." } },
        { k: "wo", col: 1, label: "Last job this kit was used on", rows: true, o: [["a", "WO-4502", "WO-4502 · Aircraft 212 · Nose gear door hinges · Today, 10:40"], ["b", "WO-4471", "WO-4471 · Aircraft 214 · Elevator trim actuator · 14 days ago"], ["c", "WO-4507", "WO-4507 · Aircraft 217 · Battery replacement · Today, 15:10"]], ok: "WO-4507",
          msg: { "": "Choose the last job the kit was used on.", "WO-4502": "The kit was checked complete at 12:05, after that job. It was last out on WO-4507.", "WO-4471": "That was two weeks ago. Today the kit was last out on WO-4507." } },
        { k: "hold", col: 1, label: "Aircraft to hold until this report is closed", multi: true, o: [["a", "212", "Aircraft 212"], ["b", "214", "Aircraft 214"], ["c", "217", "Aircraft 217"]], ok: ["217"], alt: ["212", "217"],
          msg: { "214": "This kit hasn't been on 214 today.", "212": "The kit was checked complete at 12:05, after the 212 job. The wrench went missing after that.", "*": "Hold every aircraft the kit was used on since its last complete check." } },
      ],
    },
  };
  let C = CASES[1];
  const CLOSE = [
    { k: "where", col: 0, label: "Where was the tool found?", rows: true, o: [["a", "apron", "On the apron"], ["b", "panel", "Inside tail access panel 4L"], ["c", "kit", "In another toolkit"], ["d", "none", "Not found: search complete"]], ok: "panel",
      msg: { "": "Choose where the socket was found.", apron: "The apron find was the bolt. The socket was behind tail access panel 4L.", kit: "It wasn't in another kit. It was behind tail access panel 4L.", none: "It was found, behind tail access panel 4L." } },
    { k: "also", col: 0, label: "Also found during the search (all that apply)", multi: true, o: [["a", "rag", "Rag on the left wing"], ["b", "cover", "Pitot cover"], ["c", "bolt", "Bolt on the apron"], ["d", "chocks", "Wheel chocks"]], ok: ["bolt", "rag"],
      msg: { cover: "The pitot cover belongs on the aircraft until the send-off, so it isn't FOD.", chocks: "The chocks belong at the wheels, so they aren't FOD.", "*": "You found a rag on the left wing and a bolt on the apron. Both go on the record." } },
    { k: "kit", col: 1, label: "Toolkit TK-07 re-checked", check: "Every pocket is full: all tools accounted for", ok: true,
      msg: { "*": "Tick this once the socket is back in its pocket. The report can't close with a pocket empty." } },
    { k: "by", col: 1, label: "Independent check of the bay by", o: [["a", "me", "Me"], ["b", "novak", "Cpl D. Novak"], ["c", "ross", "Sgt C. Ross"]], ok: "ross",
      msg: { "": "Choose who did the independent check.", me: "You can't be your own independent check. Sgt Ross checked the bay.", novak: "Cpl Novak is off shift, and it was his job. Sgt Ross checked the bay." } },
    { k: "rel", col: 1, label: "Hold on aircraft 214", rows: true, o: [["a", "lift", "Lift the hold myself"], ["b", "keep", "Keep 214 on hold"], ["c", "ask", "Ask Sgt Ross to release 214"]], ok: "ask",
      msg: { "": "Choose what happens to the hold.", lift: "Lifting a hold isn't yours to do. Ask the sergeant to release the aircraft.", keep: "The socket is found and the bay is checked. Ask the sergeant to release the aircraft." } },
  ];
  const same = (a, b) => (Array.isArray(b) ? Array.isArray(a) && [...a].sort().join() === b.join() : a === b);
  function check(def, form) {
    const errs = {};
    for (const f of def) {
      const v = form[f.k];
      if (same(v, f.ok) || (f.alt && same(v, f.alt))) continue;
      let m;
      if (f.multi) { const bad = (v || []).find((x) => !(f.alt || f.ok).includes(x)) || (v || []).find((x) => !f.ok.includes(x)); m = (bad && f.msg[bad]) || f.msg["*"]; }
      else m = f.msg[v == null ? "" : v] || f.msg["*"];
      errs[f.k] = m;
    }
    return errs;
  }
  /* letters for the LMS record */
  const letters = (f, v) => (f.check ? [v ? "a" : "b"] : f.multi ? (v || []).map((x) => f.o.find((o) => o[1] === x)[0]).sort() : v == null ? [] : [f.o.find((o) => o[1] === v)[0]]);
  const okLetters = (f) => (f.check ? ["a"] : f.multi ? f.ok.map((x) => f.o.find((o) => o[1] === x)[0]).sort() : [f.o.find((o) => o[1] === f.ok)[0]]);
  const choiceList = (f) => (f.check ? [{ id: "a", label: f.check + ": ticked" }, { id: "b", label: f.check + ": not ticked" }] : f.o.map((o) => ({ id: o[0], label: o[2] })));

  let root = null, S = null;
  const subs = [];
  const fresh = () => ({ view: "aircraft", acId: "214", woId: null, kitId: null, clock: C.clock, report: null, held: [], lifted: false, form: {}, errs: {}, submits: 0 });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const btn = (act, label, o = {}) => `<button class="${o.cls || "lb-btn"}" data-act="${act}"${o.v != null ? ` data-v="${esc(o.v)}"` : ""}${o.k ? ` data-k="${o.k}"` : ""}${o.attr || ""}>${label}</button>`;

  function chip(id) {
    if (S.held.includes(id) && !S.lifted) return `<span class="lb-chip hold">ON HOLD · ${S.report.id}</span>`;
    if (S.held.includes(id) && S.lifted) return `<span class="lb-chip ok">Serviceable · hold lifted ${S.liftedAt}</span>`;
    const a = C.AC.find((x) => x.id === id);
    return a.status === "ok" ? '<span class="lb-chip ok">Serviceable</span>' : '<span class="lb-chip mx">In maintenance</span>';
  }
  function field(f) {
    const v = S.form[f.k], err = S.errs[f.k];
    let body;
    if (f.check) body = `<button class="lb-check" role="checkbox" aria-checked="${!!v}" data-act="toggle" data-k="${f.k}"><i></i>${esc(f.check)}</button>`;
    else body = `<div class="lb-opts${f.rows ? " rows" : ""}" role="${f.multi ? "group" : "radiogroup"}" aria-label="${esc(f.label)}">` +
      f.o.map((o) => { const on = f.multi ? (v || []).includes(o[1]) : v === o[1]; return `<button class="lb-opt${f.multi ? " multi" : ""}" role="${f.multi ? "checkbox" : "radio"}" aria-checked="${on}" data-act="${f.multi ? "multi" : "set"}" data-k="${f.k}" data-v="${o[1]}"><i></i>${esc(o[2])}</button>`; }).join("") + "</div>";
    return `<div class="lb-field${err ? " err" : ""}" data-f="${f.k}"><div class="lb-lab">${err ? `<span class="lb-msg" role="alert">${esc(err)}</span>` : esc(f.label)}</div>${body}</div>`;
  }
  const VIEWS = {
    aircraft: () => `<h2>Aircraft</h2><table class="lb-table"><thead><tr><th>Aircraft</th><th>Status</th><th>Next launch</th><th></th></tr></thead><tbody>` +
      C.AC.map((a) => `<tr><td><b>${a.id}</b></td><td>${chip(a.id)}</td><td>${S.held.includes(a.id) && !S.lifted ? "On hold" : a.next}</td><td>${btn("ac", "Open", { v: a.id, attr: ` aria-label="Open aircraft ${a.id}"` })}</td></tr>`).join("") + "</tbody></table>",
    ac: () => {
      const rows = C.WO.filter((w) => w.ac === S.acId);
      return `<div class="lb-crumb">${btn("nav", "‹ Aircraft", { v: "aircraft", cls: "lb-link" })}</div><h2>Aircraft ${S.acId} ${chip(S.acId)}</h2>` +
        (rows.length ? `<h3>Recent work orders</h3><table class="lb-table"><thead><tr><th>Work order</th><th>Job</th><th>Closed</th><th></th></tr></thead><tbody>` +
          rows.map((w) => `<tr><td><b>${w.id}</b></td><td>${esc(w.title)}</td><td>${w.closed}</td><td>${btn("wo", "Open", { v: w.id, attr: ` aria-label="Open ${w.id}"` })}</td></tr>`).join("") + "</tbody></table>"
          : `<p class="lb-empty">No work orders closed on this aircraft in the last 7 days.</p>`);
    },
    wo: () => {
      const w = C.WO.find((x) => x.id === S.woId);
      return `<div class="lb-crumb">${btn("ac", "‹ Aircraft " + w.ac, { v: w.ac, cls: "lb-link" })}</div><h2>${w.id} <span class="lb-chip mx">Closed</span></h2>
        <dl class="lb-dl"><dt>Job</dt><dd>${esc(w.title)}</dd><dt>Closed</dt><dd>${w.closed} by ${w.by}</dd><dt>Toolkit signed out</dt><dd data-key="kit"><b>${w.kit}</b></dd><dt>Panels opened</dt><dd data-key="panel"><b>${w.panel}</b></dd><dt>Notes</dt><dd>${esc(w.notes)}</dd></dl>`;
    },
    tools: () => `<h2>Tool control</h2><h3>Toolkits</h3><table class="lb-table"><thead><tr><th>Kit</th><th>With</th><th>Last check</th><th></th></tr></thead><tbody>` +
      C.KITS.map((k) => `<tr><td><b>${k.id}</b></td><td>${k.with}</td><td>${k.bad && !(S.report && S.report.status === "Closed") ? `<span class="lb-chip hold">${k.state}</span>` : k.bad ? "Complete at 06:19 check" : k.state}</td><td>${C.HIST[k.id] ? btn("kit", "History", { v: k.id, attr: ` aria-label="History of ${k.id}"` }) : ""}</td></tr>`).join("") + `</tbody></table>
      <h3>Missing tool reports</h3>` + (S.report
        ? `<table class="lb-table"><thead><tr><th>Report</th><th>Tool</th><th>Status</th><th></th></tr></thead><tbody><tr><td><b>${S.report.id}</b></td><td>${C.rep.tool} · TK-07</td><td><span class="lb-chip ${S.report.status === "Open" ? "hold" : "ok"}">${S.report.status}</span></td><td>${btn("rep", "Open", { attr: ` aria-label="Open report ${S.report.id}"` })}</td></tr></tbody></table>`
        : `<p class="lb-empty">No open reports.</p><p>${btn("raise", "Raise missing tool report", { cls: "lb-btn primary" })}</p>`),
    kit: () => `<div class="lb-crumb">${btn("nav", "‹ Tool control", { v: "tools", cls: "lb-link" })}</div><h2>${S.kitId} history</h2><table class="lb-table"><thead><tr><th>When</th><th>Event</th><th>Result</th></tr></thead><tbody>` +
      C.HIST[S.kitId].map((h) => `<tr><td>${h[0]}</td><td>${esc(h[1])}</td><td>${h[2] ? `<span class="lb-chip ${h[2] === "Complete" ? "ok" : "hold"}">${esc(h[2])}</span>` : ""}</td></tr>`).join("") + "</tbody></table>",
    raise: () => `<div class="lb-crumb">${btn("nav", "‹ Tool control", { v: "tools", cls: "lb-link" })}</div><h2>Raise missing tool report</h2><div class="lb-form two raise"><div>${C.RAISE.filter((f) => f.col === 0).map(field).join("")}</div><div>${C.RAISE.filter((f) => f.col === 1).map(field).join("")}</div></div>
      <div class="lb-actions">${btn("raiseSubmit", "Raise report", { cls: "lb-btn primary" })}</div>`,
    report: () => {
      const r = S.report, open = r.status === "Open";
      return `<div class="lb-crumb">${btn("nav", "‹ Tool control", { v: "tools", cls: "lb-link" })}</div><h2>Report ${r.id} <span class="lb-chip ${open ? "hold" : "ok"}">${r.status}</span></h2>
        <dl class="lb-dl"><dt>Tool</dt><dd>${C.rep.tool}, from TK-07</dd><dt>Last used on</dt><dd>${C.rep.last}</dd><dt>Raised</dt><dd>${r.raised} by you. Reported to Sgt C. Ross.</dd>
        <dt>Aircraft held</dt><dd>${S.held.join(", ")} ${S.lifted ? `(hold lifted ${S.liftedAt} by Sgt C. Ross)` : open ? "" : "(release requested from Sgt C. Ross)"}</dd>` +
        (open ? "" : `<dt>Found</dt><dd>Inside tail access panel 4L. Also found: rag on the left wing, bolt on the apron.</dd><dt>Closed</dt><dd>${r.closed} by you. Independent check: Sgt C. Ross.</dd>`) + `</dl>` +
        (open && C === CASES[1] ? `<div class="lb-actions">${btn("found", "Record tool found", { cls: "lb-btn primary" })}</div>` : "");
    },
    close: () => `<div class="lb-crumb">${btn("rep", "‹ Report " + S.report.id, { cls: "lb-link" })}</div><h2>Record tool found and close ${S.report.id}</h2>
      <div class="lb-form two"><div>${CLOSE.filter((f) => f.col === 0).map(field).join("")}</div><div>${CLOSE.filter((f) => f.col === 1).map(field).join("")}</div></div>
      <div class="lb-actions">${btn("closeSubmit", "Close report", { cls: "lb-btn primary" })}</div>`,
  };
  function render() {
    if (!root) return;
    const keep = document.activeElement && root.contains(document.activeElement) ? document.activeElement : null;
    const key = keep ? [keep.dataset.act, keep.dataset.k, keep.dataset.v] : null;
    const navOn = ["aircraft", "ac", "wo"].includes(S.view) ? "aircraft" : "tools";
    root.innerHTML = `<div class="lb-top"><span class="lb-logo">LINEBOOK</span><span class="lb-practice">Practice copy · sample data</span><span class="lb-user">Cpl (you) · Day shift · <b>${S.clock}</b></span></div>
      <div class="lb-body"><nav class="lb-nav" aria-label="Linebook sections">${btn("nav", "Aircraft", { v: "aircraft", cls: "lb-navbtn" + (navOn === "aircraft" ? " on" : "") })}${btn("nav", "Tool control", { v: "tools", cls: "lb-navbtn" + (navOn === "tools" ? " on" : "") })}</nav>
      <main class="lb-main" data-view="${S.view}">${VIEWS[S.view]()}</main></div>`;
    if (key) { const again = LB.q(key[0], key[2], key[1]); again && again.focus({ preventScroll: true }); }
  }
  function apply(e) {
    const { a, v, k } = e;
    if (a === "nav") { S.view = v; S.errs = {}; }
    else if (a === "ac") { S.view = "ac"; S.acId = v; }
    else if (a === "wo") { S.view = "wo"; S.woId = v; }
    else if (a === "kit") { S.view = "kit"; S.kitId = v; }
    else if (a === "raise") { S.view = "raise"; S.form = {}; S.errs = {}; S.submits = 0; }
    else if (a === "rep") { S.view = "report"; S.errs = {}; }
    else if (a === "found") { S.view = "close"; S.form = { also: [] }; S.errs = {}; S.submits = 0; }
    else if (a === "set") { S.form[k] = v; delete S.errs[k]; }
    else if (a === "toggle") { S.form[k] = !S.form[k]; delete S.errs[k]; }
    else if (a === "multi") { const l = S.form[k] || (S.form[k] = []); const i = l.indexOf(v); i < 0 ? l.push(v) : l.splice(i, 1); delete S.errs[k]; }
    else if (a === "raiseSubmit") {
      S.submits++; S.errs = check(C.RAISE, S.form); e.errs = S.errs; e.first = S.submits === 1; e.form = JSON.parse(JSON.stringify(S.form));
      if (!Object.keys(S.errs).length) { S.report = { id: C.rep.id, status: "Open", raised: C.rep.raised }; S.held = Array.isArray(S.form.hold) ? S.form.hold.slice().sort() : ["214"]; S.clock = C.rep.raised; S.view = "report"; e.done = true; }
    } else if (a === "closeSubmit") {
      S.submits++; S.errs = check(CLOSE, S.form); e.errs = S.errs; e.first = S.submits === 1; e.form = JSON.parse(JSON.stringify(S.form));
      if (!Object.keys(S.errs).length) { S.report.status = "Closed"; S.report.closed = "06:19"; S.clock = "06:19"; S.view = "report"; e.done = true; }
    }
  }
  function act(a, v, k, scripted) {
    const e = { a, v, k, scripted: !!scripted };
    if (!scripted && LB.gate && LB.gate(e) === false) return;
    apply(e); render();
    subs.slice().forEach((f) => f(e));
  }
  const LB = {
    gate: null, CLOSE, letters, okLetters, choiceList,
    get RAISE() { return C.RAISE; },
    load(n) { C = CASES[n]; S = fresh(); render(); },
    mount(el) {
      root = el; S = fresh(); render();
      root.addEventListener("click", (ev) => { const b = ev.target.closest("[data-act]"); if (b && root.contains(b)) act(b.dataset.act, b.dataset.v, b.dataset.k); });
    },
    on(f) { subs.push(f); return () => { const i = subs.indexOf(f); i >= 0 && subs.splice(i, 1); }; },
    act: (a, v, k) => act(a, v, k, true),
    state: () => S,
    /* stage: start | raised | closed | lifted */
    reset(stage = "start") {
      C = CASES[1]; S = fresh();
      if (stage !== "start") { S.report = { id: "MT-0193", status: "Open", raised: "05:54" }; S.held = ["214"]; S.clock = "06:12"; }
      if (stage === "closed" || stage === "lifted") { S.report.status = "Closed"; S.report.closed = "06:19"; S.clock = "06:19"; }
      if (stage === "lifted") { S.lifted = true; S.liftedAt = "06:21"; S.clock = "06:21"; }
      render();
    },
    set(patch) { Object.assign(S, patch); render(); },
    lift() { S.lifted = true; S.liftedAt = "06:21"; S.clock = "06:21"; render(); },
    q(a, v, k) { return root.querySelector(`[data-act="${a}"]` + (v != null ? `[data-v="${v}"]` : "") + (k ? `[data-k="${k}"]` : "")); },
    field(k) { return root.querySelector(`[data-f="${k}"]`); },
    /* what still needs doing on the open form, for "Show me" */
    wrong(def) { return check(def, S.form); },
    firstWrong(def) { const errs = check(def, S.form); const f = def.find((x) => errs[x.k]); return f ? { f, msg: errs[f.k] } : null; },
  };
  window.LB = LB;
})();
