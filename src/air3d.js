/* air3d.js: a small real-time 3D renderer (WebGL 1, no libraries) and the flight-line scene.
   The aircraft, the apron and every inspection detail are modelled here in code, so the whole scene
   weighs a few kilobytes and runs on integrated graphics. Public API: window.AIR. */
(function () {
  "use strict";

  /* ---------------- matrix helpers (column-major) ---------------- */
  const I = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  const mulAll = (...m) => m.reduce(mul);
  const T = (x, y, z) => { const m = I(); m[12] = x; m[13] = y; m[14] = z; return m; };
  const S = (x, y, z) => { const m = I(); m[0] = x; m[5] = y; m[10] = z; return m; };
  const RX = (a) => { const m = I(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
  const RY = (a) => { const m = I(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
  const RZ = (a) => { const m = I(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
  function persp(fovy, asp, n, f) {
    const t = 1 / Math.tan(fovy / 2), m = new Float32Array(16);
    m[0] = t / asp; m[5] = t; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = (2 * f * n) / (n - f);
    return m;
  }
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  function look(eye, tgt) {
    const f = norm(sub(tgt, eye)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f), m = I();
    m[0] = s[0]; m[4] = s[1]; m[8] = s[2]; m[1] = u[0]; m[5] = u[1]; m[9] = u[2]; m[2] = -f[0]; m[6] = -f[1]; m[10] = -f[2];
    m[12] = -(s[0] * eye[0] + s[1] * eye[1] + s[2] * eye[2]);
    m[13] = -(u[0] * eye[0] + u[1] * eye[1] + u[2] * eye[2]);
    m[14] = f[0] * eye[0] + f[1] * eye[1] + f[2] * eye[2];
    return m;
  }
  const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];

  /* ---------------- mesh builder (flat shaded, per-vertex colour) ---------------- */
  class Mesh {
    constructor() { this.p = []; this.n = []; this.c = []; this.m = null; }
    tri(a, b, c, col) {
      if (this.m) { a = xf(this.m, a); b = xf(this.m, b); c = xf(this.m, c); }
      const nn = norm(cross(sub(b, a), sub(c, a)));
      for (const v of [a, b, c]) { this.p.push(v[0], v[1], v[2]); this.n.push(nn[0], nn[1], nn[2]); this.c.push(col[0], col[1], col[2]); }
    }
    quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
    /* box centred at (x,y,z) with full sizes */
    box(x, y, z, sx, sy, sz, col, colTop) {
      const X = sx / 2, Y = sy / 2, Z = sz / 2, v = (a, b, c) => [x + a * X, y + b * Y, z + c * Z];
      this.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), col);
      this.quad(v(1, -1, -1), v(-1, -1, -1), v(-1, 1, -1), v(1, 1, -1), col);
      this.quad(v(1, -1, 1), v(1, -1, -1), v(1, 1, -1), v(1, 1, 1), col);
      this.quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), col);
      this.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), colTop || col);
      this.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), col);
    }
    /* connect rings of points (each ring the same length); colour may be a function of (ringIndex, pointIndex) */
    loft(rings, col, capA, capB) {
      const cf = typeof col === "function" ? col : () => col;
      for (let i = 0; i < rings.length - 1; i++) {
        const A = rings[i], B = rings[i + 1], n = A.length;
        for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.quad(A[j], A[k], B[k], B[j], cf(i, j)); }
      }
      const cap = (R, c) => { const mid = R.reduce((s, p) => [s[0] + p[0] / R.length, s[1] + p[1] / R.length, s[2] + p[2] / R.length], [0, 0, 0]); for (let j = 0; j < R.length; j++) this.tri(mid, R[j], R[(j + 1) % R.length], c); };
      if (capA) cap(rings[0], capA === true ? cf(0, 0) : capA);
      if (capB) cap(rings[rings.length - 1], capB === true ? cf(rings.length - 2, 0) : capB);
    }
    with(m, fn) { const old = this.m; this.m = old ? mul(old, m) : m; fn(); this.m = old; }
  }
  /* ring of an ellipse in the YZ plane at station x */
  const ringX = (x, yc, hw, hh, n = 14, zc = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [x, yc + Math.sin(a) * hh, zc + Math.cos(a) * hw]; });
  /* ring of a circle around an arbitrary axis: 'y' (XZ plane) or 'z' (XY plane) */
  const ringY = (y, xc, zc, r, n = 12) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [xc + Math.cos(a) * r, y, zc + Math.sin(a) * r]; });
  const ringZ = (z, xc, yc, r, n = 14) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [xc + Math.cos(a) * r, yc + Math.sin(a) * r, z]; });

  /* ---------------- palette (matte, gouache-like) ---------------- */
  const C = {
    body: [0.86, 0.87, 0.85], belly: [0.72, 0.74, 0.74], spine: [0.14, 0.2, 0.32], accent: [0.92, 0.47, 0.13],
    glass: [0.16, 0.27, 0.34], glassHi: [0.33, 0.47, 0.54], dark: [0.1, 0.11, 0.13], tyre: [0.09, 0.09, 0.1], steel: [0.62, 0.65, 0.68],
    prop: [0.13, 0.13, 0.15], propTip: [0.93, 0.76, 0.2], red: [0.82, 0.14, 0.12], chock: [0.95, 0.74, 0.1],
    apron: [0.33, 0.35, 0.38], apron2: [0.3, 0.32, 0.35], line: [0.93, 0.78, 0.2], white: [0.9, 0.91, 0.92], snow: [0.84, 0.88, 0.93],
    hangar: [0.36, 0.42, 0.5], hangarDoor: [0.29, 0.34, 0.42], lit: [1.0, 0.82, 0.5], cart: [0.75, 0.16, 0.14], cone: [0.95, 0.45, 0.1],
    tree: [0.12, 0.2, 0.22], rag: [0.76, 0.2, 0.18], rag2: [0.62, 0.15, 0.14], cavity: [0.05, 0.06, 0.07], panel: [0.8, 0.81, 0.8],
  };

  /* ---------------- modelled aircraft (optional) ---------------- */
  /* src/air_mesh.js holds the airframe modelled in Blender (tools/build_aircraft.py). If it is not loaded,
     the simple shapes built below are used instead, so the lesson still runs without the file. */
  const MESH = window.AIR_MESH && window.AIR_MESH.v === 1 && window.AIR_MESH.parts ? window.AIR_MESH : null;
  const ANC = (MESH && MESH.anchors) || {};
  const hasMesh = (name) => !!(MESH && MESH.parts[name]);
  /* indexed, quantized part -> the flat {p, n, c} triangle arrays the renderer draws */
  function meshPart(name) {
    const d = MESH.parts[name];
    const bin = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
    const P = new Int16Array(bin(d.P)), N = new Int8Array(bin(d.N)), K = new Uint8Array(bin(d.C)), X = d.nv > 65535 ? new Uint32Array(bin(d.I)) : new Uint16Array(bin(d.I));
    const n = X.length, p = new Float32Array(n * 3), nn = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const k = X[i] * 3, o = i * 3; for (let a = 0; a < 3; a++) { p[o + a] = P[k + a] * d.s; nn[o + a] = N[k + a] / 127; c[o + a] = K[k + a] / 255; } }
    return { p, n: nn, c };
  }

  /* ---------------- aircraft geometry ---------------- */
  /* Axes: +x nose, +y up, +z the aircraft's right wing. Units are metres. */
  const FUS = [[4.5, 1.55, 0.36, 0.38], [3.6, 1.55, 0.5, 0.55], [2.4, 1.56, 0.56, 0.66], [1.0, 1.6, 0.56, 0.7], [-0.6, 1.62, 0.52, 0.66], [-2.2, 1.66, 0.4, 0.5], [-3.8, 1.72, 0.24, 0.32], [-5.0, 1.8, 0.07, 0.13]];
  const wingY = (z) => 1.02 + Math.abs(z) * 0.085;
  function wingRing(z, le, chord, th) {
    const y = wingY(z);
    return [[le, y, z], [le - 0.22 * chord, y + th * 0.55, z], [le - 0.68 * chord, y + th * 0.4, z], [le - chord, y + 0.02, z], [le - 0.68 * chord, y - th * 0.3, z], [le - 0.22 * chord, y - th * 0.45, z]];
  }
  function buildBody() {
    const m = new Mesh();
    /* fuselage: top third dark spine, belly slightly darker */
    const rings = FUS.map(([x, y, w, h]) => ringX(x, y, w, h, 14));
    m.loft(rings, (i, j) => (j >= 2 && j <= 4 ? (i < 1 ? C.dark : C.spine) : j >= 9 && j <= 11 ? C.belly : C.body), C.dark, C.body);
    /* nose ring and exhaust stubs */
    m.loft([ringX(4.5, 1.55, 0.36, 0.38), ringX(4.58, 1.55, 0.31, 0.32)], C.steel, false, C.dark);
    m.box(3.7, 1.42, 0.54, 0.5, 0.1, 0.1, C.dark); m.box(3.7, 1.42, -0.54, 0.5, 0.1, 0.1, C.dark);
    /* canopy */
    const can = [[2.65, 2.08, 0.26, 0.06], [2.0, 2.14, 0.4, 0.36], [1.0, 2.2, 0.43, 0.5], [0.0, 2.2, 0.41, 0.46], [-0.75, 2.14, 0.33, 0.2], [-1.05, 2.1, 0.2, 0.05]];
    m.loft(can.map(([x, y, w, h]) => ringX(x, y, w, h, 12)), (i, j) => (j >= 1 && j <= 4 ? C.glassHi : C.glass), C.glass, C.glass);
    m.box(0.55, 2.42, 0, 0.07, 0.6, 0.86, C.spine); /* canopy bow between the two seats */
    /* wings */
    for (const s of [-1, 1]) {
      const r = [wingRing(s * 0.4, 1.7, 2.1, 0.3), wingRing(s * 2.6, 1.36, 1.6, 0.22), wingRing(s * 4.85, 1.02, 1.08, 0.13)];
      m.loft(r, (i, j) => (j >= 3 ? C.belly : C.body));
      m.loft([wingRing(s * 4.85, 1.02, 1.08, 0.13), wingRing(s * 5.1, 0.95, 0.9, 0.09)], C.accent, false, C.accent);
      /* wing walk strip beside the fuselage */
      const z0 = s * 0.62, z1 = s * 1.05, yy = (z) => wingY(z) + 0.168;
      m.quad([1.1, yy(z0), z0], [0.1, yy(z0) - 0.02, z0], [0.1, yy(z1) - 0.02, z1], [1.1, yy(z1), z1], C.dark);
      /* tailplane */
      const tp = (z, le, ch, th) => { const y = 1.92; return [[le, y, z], [le - 0.3 * ch, y + th, z], [le - ch, y, z], [le - 0.3 * ch, y - th, z]]; };
      m.loft([tp(s * 0.1, -3.75, 1.15, 0.07), tp(s * 1.9, -4.1, 0.7, 0.04)], C.body, false, C.accent);
      /* main gear */
      m.box(0.3, 0.72, s * 1.3, 0.09, 0.78, 0.09, C.steel);
      m.loft([ringZ(s * 1.3 - 0.1, 0.3, 0.3, 0.3), ringZ(s * 1.3 + 0.1, 0.3, 0.3, 0.3)], C.tyre, C.steel, C.steel);
    }
    /* fin and rudder */
    const fin = (y, le, ch, th) => [[le, y, 0], [le - 0.3 * ch, y, th], [le - ch, y, 0], [le - 0.3 * ch, y, -th]];
    m.loft([fin(1.95, -3.3, 1.75, 0.07), fin(3.35, -4.35, 0.75, 0.035)], (i, j) => C.spine, false, C.accent);
    /* nose gear */
    m.box(3.4, 0.62, 0, 0.08, 0.86, 0.08, C.steel);
    m.loft([ringZ(-0.08, 3.4, 0.23, 0.23), ringZ(0.08, 3.4, 0.23, 0.23)], C.tyre, C.steel, C.steel);
    /* pitot tube under the left wing */
    m.box(1.62, wingY(-3.6) - 0.1, -3.6, 0.5, 0.035, 0.035, C.steel);
    m.box(1.4, wingY(-3.6) - 0.06, -3.6, 0.08, 0.08, 0.04, C.steel);
    /* tail number 214 on both sides of the fin, built from small blocks */
    const SEG = { 2: "abged", 1: "bc", 4: "fgbc" };
    const seg = (ox, oy, z, d, flip) => {
      const w = 0.2, h = 0.34, t = 0.045, put = (x, y, sx, sy) => m.box(ox + x * flip, oy + y, z, sx, sy, 0.012, C.white);
      for (const ch of SEG[d]) {
        if (ch === "a") put(0, h / 2, w, t); if (ch === "g") put(0, 0, w, t); if (ch === "d") put(0, -h / 2, w, t);
        if (ch === "b") put(w / 2, h / 4, t, h / 2 + t); if (ch === "c") put(w / 2, -h / 4, t, h / 2 + t);
        if (ch === "f") put(-w / 2, h / 4, t, h / 2 + t); if (ch === "e") put(-w / 2, -h / 4, t, h / 2 + t);
      }
    };
    /* viewed from the left (-z) x runs right-to-left, so digits are mirrored per side */
    [2, 1, 4].forEach((d, i) => { seg(-4.65 + i * 0.3, 2.45, 0.062, d, 1); });
    [2, 1, 4].forEach((d, i) => { seg(-4.05 - i * 0.3, 2.45, -0.062, d, -1); });
    /* cowl panel on the right side, and the tail access panel frame on the left */
    m.quad([3.55, 1.78, 0.5], [2.75, 1.82, 0.565], [2.75, 1.3, 0.585], [3.55, 1.32, 0.52], [0.8, 0.81, 0.79]);
    return m;
  }
  function buildProp() {
    const m = new Mesh();
    m.loft([ringX(0, 0, 0.3, 0.3, 12), ringX(0.2, 0, 0.24, 0.24, 12), ringX(0.52, 0, 0.03, 0.03, 12)], C.steel, false, true);
    for (let b = 0; b < 4; b++) m.with(RX((b * Math.PI) / 2), () => {
      m.with(RY(0.35), () => { m.box(0.08, 0.62, 0, 0.03, 0.9, 0.17, C.prop); m.box(0.08, 1.12, 0, 0.03, 0.12, 0.15, C.propTip); });
    });
    return m;
  }
  function buildDisc() { /* blurred propeller disc used at speed */
    const m = new Mesh(); const N = 40, r = ringX(0.13, 0, 1.05, 1.05, N), t = ringX(0.13, 0, 1.18, 1.18, N);
    for (let j = 0; j < N; j++) { const k = (j + 1) % N; m.tri([0.13, 0, 0], r[j], r[k], [0.6, 0.6, 0.62]); m.quad(r[j], t[j], t[k], r[k], [0.95, 0.8, 0.3]); } /* the yellow tips blur into a ring */
    return m;
  }
  function chockMesh() {
    const m = new Mesh();
    for (const s of [-1, 1]) for (const f of [-1, 1]) {
      const x = 0.3 + f * 0.4, z = s * 1.3;
      const w = 0.18;
      const a = [x - f * 0.12, 0, z - w], b = [x + f * 0.14, 0, z - w], c = [x - f * 0.12, 0.17, z - w];
      const a2 = [a[0], 0, z + w], b2 = [b[0], 0, z + w], c2 = [c[0], 0.17, z + w];
      m.tri(a, b, c, C.chock); m.tri(a2, c2, b2, C.chock); m.quad(b, b2, c2, c, C.chock); m.quad(a, c, c2, a2, C.chock);
    }
    for (const s of [-1, 1]) m.box(0.3, 0.06, s * 1.52, 0.8, 0.02, 0.02, C.dark); /* rope joining each pair */
    return m;
  }
  function pitotCover() {
    const m = new Mesh(); const y = wingY(-3.6) - 0.1;
    m.box(1.72, y, -3.6, 0.36, 0.075, 0.075, C.red);
    return m;
  }
  function streamer() { /* hangs from the pitot cover; swung by its matrix */
    const m = new Mesh();
    m.quad([0, 0, -0.035], [0, 0, 0.035], [0, -0.42, 0.035], [0, -0.42, -0.035], C.red);
    m.quad([0.001, -0.2, -0.03], [0.001, -0.2, 0.03], [0.001, -0.24, 0.03], [0.001, -0.24, -0.03], C.white);
    return m;
  }
  function ragMesh() {
    const m = new Mesh(); const cx = 0.62, cz = -2.25, y = wingY(cz) + 0.115;
    const pts = [[0.3, 0.02], [0.16, 0.2], [-0.06, 0.24], [-0.28, 0.1], [-0.24, -0.14], [-0.04, -0.22], [0.2, -0.16]];
    const h = [0.04, 0.09, 0.03, 0.07, 0.02, 0.08, 0.03];
    const sy = (i) => (ANC.rag ? ANC.rag[i] + 0.004 : y); /* skin height under each corner when the modelled wing is loaded */
    for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; m.tri([cx, sy(7) + 0.11, cz], [cx + pts[i][0], sy(i) + h[i], cz + pts[i][1]], [cx + pts[j][0], sy(j) + h[j], cz + pts[j][1]], i % 2 ? C.rag : C.rag2); }
    return m;
  }
  function boltMesh() {
    const m = new Mesh();
    m.with(mulAll(T(1.15, 0.045, 2.15), RY(0.7), RZ(Math.PI / 2)), () => {
      m.loft([ringY(0, 0, 0, 0.022, 8), ringY(0.16, 0, 0, 0.022, 8)], C.steel, true, true);
      m.loft([ringY(0.16, 0, 0, 0.045, 6), ringY(0.2, 0, 0, 0.045, 6)], [0.72, 0.74, 0.76], true, true);
    });
    return m;
  }
  function latchMesh() { /* quarter-turn latch flap; hinge at its top edge, local origin there */
    const m = new Mesh();
    m.box(0, -0.1, 0.012, 0.17, 0.2, 0.02, C.steel);
    m.box(0, -0.1, -0.003, 0.15, 0.18, 0.008, C.accent);
    m.box(0, -0.17, 0.026, 0.06, 0.03, 0.012, C.dark);
    return m;
  }
  function tailPanel() { /* door of the tail access panel, hinge along its bottom edge (local origin) */
    const m = new Mesh();
    m.box(0, 0.16, -0.008, 0.62, 0.32, 0.016, C.panel);
    for (const [x, y] of [[-0.27, 0.03], [0.27, 0.03], [-0.27, 0.29], [0.27, 0.29], [0, 0.29]]) m.box(x, y, -0.02, 0.035, 0.035, 0.01, C.steel);
    return m;
  }
  function tailCavity() {
    const m = new Mesh(); const x = -3.0, y = 1.52, z = -0.335;
    m.quad([x - 0.31, y, z], [x + 0.31, y, z], [x + 0.31, y + 0.32, z + 0.03], [x - 0.31, y + 0.32, z + 0.03], C.cavity);
    /* a control rod and bracket inside */
    m.box(x, y + 0.2, z - 0.012, 0.58, 0.03, 0.012, C.steel); m.box(x + 0.16, y + 0.16, z - 0.012, 0.06, 0.12, 0.014, [0.4, 0.42, 0.45]);
    return m;
  }
  function socketMesh() {
    const m = new Mesh();
    const at = ANC.socket || [-3.12, 1.575, -0.36]; /* with the modelled airframe the socket lies inside the panel bay */
    m.with(mulAll(T(at[0], at[1], at[2]), RZ(Math.PI / 2 + 0.25)), () => {
      m.loft([ringY(-0.05, 0, 0, 0.034, 10), ringY(0.05, 0, 0, 0.034, 10)], (i, j) => (j % 2 ? [0.92, 0.93, 0.95] : [0.7, 0.72, 0.76]), [0.2, 0.2, 0.22], [0.2, 0.2, 0.22]);
    });
    return m;
  }

  /* ---------------- FOD walk: six things that don't belong on the stand ---------------- */
  const ITEMS = { washer: [3.9, 0.02, 0.62], tie: [1.0, 0.02, -5.5], pen: [-4.4, 0.03, 0.7], cap: [-0.2, 0.05, -6.1], wire: [0.1, 0.02, 3.9], glove: [2.3, 0.04, 5.4] };
  const DECOYS = { cone: [[1.4, 0.3, -6.3], [1.4, 0.3, 6.3], [-6.4, 0.3, 0.9]], chocks: [[0.3, 0.1, -1.3], [0.3, 0.1, 1.3]], cart: [[-1.4, 0.6, -7.2]], ext: [[4.4, 0.5, -6.4]], cover: [[1.72, 1.2, -3.6]] };
  function itemMesh(id) {
    const m = new Mesh(), [x, y, z] = ITEMS[id];
    if (id === "washer") { const o = ringY(y, x, z, 0.075, 10), i = ringY(y, x, z, 0.035, 10), o2 = ringY(y + 0.015, x, z, 0.075, 10), i2 = ringY(y + 0.015, x, z, 0.035, 10); m.loft([o, o2], [0.8, 0.82, 0.85]); for (let k = 0; k < 10; k++) { const n = (k + 1) % 10; m.quad(o2[k], i2[k], i2[n], o2[n], [0.88, 0.9, 0.93]); } }
    if (id === "tie") m.with(mulAll(T(x, y, z), RY(0.6)), () => { m.box(0, 0.006, 0, 0.3, 0.012, 0.022, [0.93, 0.93, 0.9]); m.box(0.14, 0.012, 0, 0.035, 0.024, 0.04, [0.93, 0.93, 0.9]); });
    if (id === "pen") m.with(mulAll(T(x, y, z), RY(-0.9)), () => { m.box(0, 0, 0, 0.17, 0.025, 0.025, [0.16, 0.32, 0.75]); m.box(0.1, 0, 0, 0.04, 0.02, 0.02, [0.85, 0.85, 0.88]); });
    if (id === "cap") m.loft([ringY(0, x, z, 0.055, 10), ringY(0.07, x, z, 0.048, 10)], [0.95, 0.8, 0.1], false, [0.98, 0.86, 0.2]);
    if (id === "wire") m.with(mulAll(T(x, y, z), RY(0.3)), () => { let px = -0.18, pz = 0; for (let k = 1; k <= 6; k++) { const nx = -0.18 + k * 0.06, nz = (k % 2 ? 0.035 : -0.03); m.box((px + nx) / 2, 0.006, (pz + nz) / 2, 0.07, 0.012, 0.014, [0.82, 0.84, 0.88]); px = nx; pz = nz; } });
    if (id === "glove") m.with(mulAll(T(x, y, z), RY(1.1)), () => { m.box(0, 0.02, 0, 0.2, 0.04, 0.13, [0.72, 0.55, 0.32]); for (let k = 0; k < 4; k++) m.box(0.15, 0.018, -0.048 + k * 0.032, 0.1, 0.03, 0.026, [0.76, 0.6, 0.36]); m.box(0.02, 0.018, 0.09, 0.08, 0.03, 0.03, [0.76, 0.6, 0.36]); m.box(-0.12, 0.022, 0, 0.05, 0.044, 0.13, [0.3, 0.3, 0.32]); });
    return m;
  }

  /* ---------------- environment ---------------- */
  function buildEnv() {
    const m = new Mesh();
    /* apron slabs */
    const G = 9;
    for (let i = -10; i < 10; i++) for (let j = -10; j < 10; j++) {
      const x = i * G, z = j * G, c = (i + j) & 1 ? C.apron : C.apron2;
      m.quad([x, 0, z], [x, 0, z + G - 0.06], [x + G - 0.06, 0, z + G - 0.06], [x + G - 0.06, 0, z], c);
    }
    const strip = (x0, z0, x1, z1, w, col, y = 0.012) => { const d = norm([x1 - x0, 0, z1 - z0]), px = -d[2] * w / 2, pz = d[0] * w / 2; m.quad([x0 + px, y, z0 + pz], [x0 - px, y, z0 - pz], [x1 - px, y, z1 - pz], [x1 + px, y, z1 + pz], col); };
    /* parking line under the aircraft, lead-out curve to the taxi line */
    strip(-7, 0, 9, 0, 0.16, C.line);
    let px = 9, pz = 0;
    for (let k = 1; k <= 10; k++) { const a = (k / 10) * (Math.PI / 2), nx = 9 + Math.sin(a) * 9, nz = -(1 - Math.cos(a)) * 9; strip(px, pz, nx, nz, 0.16, C.line); px = nx; pz = nz; }
    strip(18, -80, 18, 80, 0.2, C.line);
    strip(-7, -1.2, -7, 1.2, 0.16, C.line); /* stop bar */
    for (let k = -3; k <= 3; k++) if (k) strip(-12, k * 14 - 1, 14, k * 14 - 1, 0.1, C.white, 0.011); /* stand dividers */
    /* hangar behind the tail */
    m.box(-34, 5, 0, 16, 10, 64, C.hangar, [0.3, 0.35, 0.42]);
    /* snow-covered pitched roof, with a darker eave line */
    m.quad([-26, 10, -32.6], [-26, 10, 32.6], [-34, 12.4, 32.6], [-34, 12.4, -32.6], C.snow);
    m.quad([-34, 12.4, -32.6], [-34, 12.4, 32.6], [-42, 10, 32.6], [-42, 10, -32.6], [0.7, 0.75, 0.82]);
    for (const z of [-32.6, 32.6]) m.tri([-26, 10, z], [-34, 12.4, z], [-42, 10, z], C.hangar);
    m.box(-25.8, 10.02, 0, 0.5, 0.22, 65.4, [0.9, 0.93, 0.97]);
    /* doors: ribbed panels, one open bay with a lit interior */
    for (let k = -3; k <= 3; k++) {
      const z = k * 8.6;
      if (k === 1) {
        m.quad([-31, 0.02, z - 4.1], [-31, 0.02, z + 4.1], [-25.9, 0.02, z + 4.1], [-25.9, 0.02, z - 4.1], [0.62, 0.5, 0.36]);
        m.quad([-31, 0, z + 4.1], [-31, 0, z - 4.1], [-31, 7.2, z - 4.1], [-31, 7.2, z + 4.1], [0.78, 0.6, 0.36]);
        for (const zz of [z - 4.1, z + 4.1]) m.quad([-31, 0, zz], [-25.9, 0, zz], [-25.9, 7.2, zz], [-31, 7.2, zz], [0.6, 0.46, 0.3]);
        m.quad([-31, 7.2, z - 4.1], [-25.9, 7.2, z - 4.1], [-25.9, 7.2, z + 4.1], [-31, 7.2, z + 4.1], [0.5, 0.4, 0.28]);
        for (const zz of [-2, 2]) m.box(-28.4, 6.9, z + zz, 0.9, 0.14, 0.5, [1, 0.93, 0.72]);
        m.box(-30.6, 1.0, z - 2.6, 0.7, 2.0, 2.2, [0.36, 0.22, 0.14]); m.box(-30.6, 0.6, z + 2.4, 0.7, 1.2, 1.6, [0.5, 0.16, 0.12]);
      } else {
        m.box(-25.9, 3.6, z, 0.2, 7.2, 8.2, C.hangarDoor);
        for (let r = -3; r <= 3; r++) m.box(-25.78, 3.6, z + r * 1.1, 0.05, 7.0, 0.07, [0.24, 0.29, 0.37]);
      }
      m.box(-25.75, 3.7, z + 4.3, 0.34, 7.4, 0.3, [0.25, 0.3, 0.38]);
      if (k % 2) { m.box(-25.6, 8.9, z, 0.5, 0.16, 0.5, [0.2, 0.22, 0.26]); m.box(-25.6, 8.78, z, 0.34, 0.08, 0.34, [1, 0.9, 0.62]); }
    }
    m.box(-25.75, 3.7, -3 * 8.6 - 4.3, 0.34, 7.4, 0.3, [0.25, 0.3, 0.38]);
    m.box(-25.85, 8.3, 0, 0.2, 0.7, 60, [0.22, 0.26, 0.33]);
    /* warm light on the apron: out of the open bay, and under the two masts. Colour fades to the apron grey at the rim. */
    const pool = (x, z, rx, rz, cIn, a0 = 0, a1 = Math.PI * 2) => {
      const N = 30, cOut = [0.315, 0.335, 0.365], y = 0.008;
      for (let k = 0; k < N; k++) {
        const u = a0 + (a1 - a0) * (k / N), v = a0 + (a1 - a0) * ((k + 1) / N);
        for (const [vx, vz, col] of [[x, z, cIn], [x + Math.cos(u) * rx, z + Math.sin(u) * rz, cOut], [x + Math.cos(v) * rx, z + Math.sin(v) * rz, cOut]]) { m.p.push(vx, y, vz); m.n.push(0, 1, 0); m.c.push(col[0], col[1], col[2]); }
      }
    };
    pool(-25.9, 8.6, 15, 8.5, [0.66, 0.54, 0.38], -Math.PI / 2, Math.PI / 2);
    for (const z of [-22, 22]) pool(-17, z, 11, 10, [0.44, 0.43, 0.42]);
    /* a second aircraft shape parked two stands away, kept simple */
    m.with(T(0, 0, 28), () => { m.loft(FUS.map(([x, y, w, h]) => ringX(x, y, w, h, 8)), [0.6, 0.62, 0.64], true, true); m.box(0.4, 1.1, 0, 1.6, 0.14, 10, [0.58, 0.6, 0.62]); m.box(-4.2, 2.6, 0, 1.1, 1.5, 0.08, C.spine); });
    /* light masts */
    for (const z of [-22, 22]) { m.box(-22, 6, z, 0.22, 12, 0.22, [0.25, 0.27, 0.3]); m.box(-21.6, 12, z, 1.2, 0.3, 1.6, C.lit); }
    /* tool cart by the left wing */
    m.with(mulAll(T(-1.4, 0, -7.2), RY(0.5)), () => {
      m.box(0, 0.62, 0, 1.1, 0.7, 0.6, C.cart, [0.6, 0.12, 0.1]); m.box(0, 0.2, 0, 1.0, 0.06, 0.5, C.dark);
      for (const [a, b] of [[-0.42, -0.24], [0.42, -0.24], [-0.42, 0.24], [0.42, 0.24]]) m.box(a, 0.1, b, 0.14, 0.2, 0.08, C.tyre);
      m.box(0.56, 0.9, 0, 0.04, 0.3, 0.5, C.steel);
    });
    /* cones at the wingtips and tail */
    for (const [x, z] of [[1.4, -6.3], [1.4, 6.3], [-6.4, 0.9]]) { m.loft([ringY(0, x, z, 0.2, 8), ringY(0.55, x, z, 0.04, 8)], C.cone, false, true); m.box(x, 0.02, z, 0.46, 0.04, 0.46, C.cone); }
    /* fire extinguisher stand */
    m.box(4.4, 0.45, -6.4, 0.3, 0.9, 0.3, C.red); m.box(4.4, 0.95, -6.4, 0.12, 0.14, 0.12, C.dark);
    /* snow banks along the apron edge, and a dark tree line beyond */
    for (let k = -8; k <= 8; k++) { const z = k * 9.5, h = 0.9 + ((k * 37) % 5) * 0.14; m.loft([[[36, 0, z - 5], [44, 0, z - 5], [40, h, z - 4]], [[36, 0, z + 5], [44, 0, z + 5], [40.6, h * 0.8, z + 4]]], C.snow, true, true); }
    for (const sz of [-1, 1]) for (let k = -3; k <= 3; k++) { const x = k * 9.5, h = 0.8 + (((k + 9) * 29) % 5) * 0.13; m.loft([[[x - 5, 0, sz * 84], [x - 5, 0, sz * 91], [x - 4, h, sz * 87.5]], [[x + 5, 0, sz * 84], [x + 5, 0, sz * 91], [x + 4, h * 0.8, sz * 88]]], C.snow, true, true); }
    /* conifers: three stacked tiers each, in two staggered rows on three sides */
    const rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
    const fir = (x, z, h, i) => {
      const r = h * 0.3, t = 0.82 + rnd(i + 5) * 0.3, dark = [C.tree[0] * t, C.tree[1] * t, C.tree[2] * t], frost = [0.3, 0.38, 0.43];
      m.loft([ringY(0, x, z, r, 7), ringY(h * 0.46, x, z, r * 0.2, 7)], dark, false, false);
      m.loft([ringY(h * 0.3, x, z, r * 0.74, 7), ringY(h * 0.74, x, z, r * 0.12, 7)], dark, false, false);
      m.loft([ringY(h * 0.6, x, z, r * 0.46, 7), ringY(h, x, z, 0.02, 7)], (a, j) => (j % 7 < 2 ? frost : dark), false, false);
    };
    let ti = 0;
    for (let k = -17; k <= 17; k++) for (const row of [0, 1]) { ti++; fir(66 + row * 7 + rnd(ti) * 3, k * 5.6 + row * 2.8 + (rnd(ti + 40) - 0.5) * 2, 6.5 + rnd(ti + 80) * 5 + row * 1.5, ti); }
    for (const sz of [-1, 1]) for (let k = -9; k <= 11; k++) for (const row of [0, 1]) { ti++; fir(k * 6 + row * 3 + (rnd(ti) - 0.5) * 2, sz * (97 + row * 7 + rnd(ti + 40) * 3), 6.5 + rnd(ti + 80) * 5 + row * 1.5, ti); }
    return m;
  }
  function buildSky() {
    /* pre-dawn: deep blue overhead, through violet, to a pink-orange band low in the east (+x). Colours are per vertex, so the gradient is smooth. */
    const m = new Mesh(), R = 300, N = 48;
    /* [elevation 0..1, colour toward the sunrise, colour away from it] */
    const rows = [[-0.07, [0.86, 0.68, 0.58], [0.66, 0.58, 0.62]], [-0.012, [0.9, 0.66, 0.54], [0.62, 0.55, 0.64]], [0.012, [0.99, 0.6, 0.36], [0.6, 0.52, 0.66]], [0.04, [0.97, 0.47, 0.34], [0.55, 0.47, 0.66]],
      [0.075, [0.86, 0.4, 0.45], [0.47, 0.42, 0.65]], [0.12, [0.66, 0.38, 0.56], [0.39, 0.38, 0.63]], [0.19, [0.44, 0.36, 0.62], [0.31, 0.34, 0.6]], [0.3, [0.29, 0.32, 0.6], [0.24, 0.29, 0.56]],
      [0.46, [0.2, 0.26, 0.53], [0.18, 0.24, 0.5]], [0.68, [0.14, 0.2, 0.44], [0.13, 0.19, 0.42]], [1.0, [0.1, 0.15, 0.36], [0.1, 0.15, 0.36]]];
    const pt = (e, a) => { const r = Math.cos(e * Math.PI / 2); return [Math.cos(a) * r * R, Math.sin(e * Math.PI / 2) * R, Math.sin(a) * r * R]; };
    /* soft cloud streaks near the glow, like brush strokes */
    const streak = (e, a) => Math.max(0, Math.sin(e * 95 + Math.sin(a * 3.0) * 1.7 + Math.cos(a) * 2.0)) * Math.max(0, 1 - Math.abs(e - 0.075) / 0.075);
    const col = (i, a) => {
      const w = Math.pow(0.5 + 0.5 * Math.cos(a), 2.2), A = rows[i][1], B = rows[i][2], k = streak(rows[i][0], a) * 0.22 * w;
      return [B[0] + (A[0] - B[0]) * w + k * 0.5, B[1] + (A[1] - B[1]) * w - k * 0.18, B[2] + (A[2] - B[2]) * w - k * 0.1];
    };
    const put = (v, c) => { m.p.push(v[0], v[1], v[2]); m.n.push(0, -1, 0); m.c.push(c[0], c[1], c[2]); };
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) {
      const a0 = (j / N) * Math.PI * 2, a1 = ((j + 1) / N) * Math.PI * 2, e0 = rows[i][0], e1 = rows[i + 1][0];
      const q = [[pt(e0, a0), col(i, a0)], [pt(e0, a1), col(i, a1)], [pt(e1, a1), col(i + 1, a1)], [pt(e1, a0), col(i + 1, a0)]];
      for (const k of [0, 1, 2, 0, 2, 3]) put(q[k][0], q[k][1]);
    }
    return m;
  }

  /* ---------------- GL plumbing ---------------- */
  let gl, prog, canvas, parts = {}, running = false, raf = 0, last = 0, paused = false;
  const VS = `attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uVP;uniform mat4 uM;varying vec3 vN;varying vec3 vC;varying vec3 vW;
    void main(){vec4 w=uM*vec4(aP,1.0);vW=w.xyz;vN=mat3(uM)*aN;vC=aC;gl_Position=uVP*w;}`;
  const FS = `precision mediump float;varying vec3 vN;varying vec3 vC;varying vec3 vW;uniform vec3 uEye;uniform vec3 uSun;uniform float uFlat;uniform float uAlpha;uniform vec3 uTint;uniform float uSpec;uniform float uFres;
    void main(){
      if(uFlat>1.5){gl_FragColor=vec4(uTint,uAlpha);return;}
      vec3 c=vC;float al=uAlpha;
      if(uFlat<0.5){
        vec3 n=normalize(vN);vec3 v=normalize(uEye-vW);float nv=dot(n,v);
        /* two-sided: flip a normal that clearly faces away; one that only just does (a smooth normal near the outline) is eased to the edge instead */
        if(nv<-0.3){n=-n;nv=-nv;}else if(nv<0.0){n=normalize(n-v*nv);nv=0.0;}
        float d=max(dot(n,uSun),0.0);
        /* hemisphere ambient: cool sky from above, warm light bounced off the apron from below */
        float h=n.y*0.5+0.5;
        vec3 amb=mix(vec3(0.4,0.35,0.36),vec3(0.62,0.66,0.78),h*h*(3.0-2.0*h));
        c=vC*(amb+vec3(1.05,0.86,0.66)*d*0.85);
        float fr=pow(1.0-nv,3.0);
        c+=vec3(1.0,0.75,0.5)*fr*0.08;
        float sp=0.0;
        if(uSpec>0.0){
          vec3 hv=normalize(uSun+v);
          sp=pow(max(dot(n,hv),0.0),mix(26.0,140.0,step(0.5,uFres)))*uSpec*step(0.0,dot(n,uSun));
          c+=vec3(1.0,0.9,0.76)*sp;
        }
        if(uFres>0.0){
          /* glass: mirrors the sky more, and lets less through, the flatter you look along it */
          vec3 r=reflect(-v,n);
          vec3 sky=mix(vec3(0.95,0.6,0.46),vec3(0.2,0.27,0.52),clamp(r.y*1.6+0.15,0.0,1.0));
          c=mix(c,sky,clamp(0.18+fr*0.75,0.0,1.0)*uFres);
          al=clamp(uAlpha+(fr*0.55+sp)*uFres,0.0,0.95);
        }
        float f=clamp((length(uEye-vW)-30.0)/170.0,0.0,1.0);
        c=mix(c,vec3(0.86,0.68,0.58),f*f);
      }
      gl_FragColor=vec4(c*uTint,al);}`;
  function part(name, mesh, opts = {}) {
    const buf = (arr) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW); return b; };
    parts[name] = Object.assign({ p: buf(mesh.p), n: buf(mesh.n), c: buf(mesh.c), count: mesh.p.length / 3, on: true, air: true, shadow: true, m: I(), alpha: 1, flat: 0 }, opts);
  }
  function compile() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    prog.loc = {}; for (const u of ["uVP", "uM", "uEye", "uSun", "uFlat", "uAlpha", "uTint", "uSpec", "uFres"]) prog.loc[u] = gl.getUniformLocation(prog, u);
    prog.at = { aP: gl.getAttribLocation(prog, "aP"), aN: gl.getAttribLocation(prog, "aN"), aC: gl.getAttribLocation(prog, "aC") };
  }

  /* ---------------- scene state ---------------- */
  const SUN = norm([0.72, 0.42, -0.36]);
  const st = {
    cam: { yaw: -2.3, pitch: 0.22, dist: 17, tgt: [0, 1.4, 0] }, fly: null, orbit: false,
    air: { x: 0, z: 0, yaw: 0 }, prop: { ang: 0.4, rpm: 0, target: 0 },
    latch: 1, latchTo: 1, panel: 0, panelTo: 0, t: 0, anims: [], socketIn: true, shift: 0, shiftTo: 0, track: null,
  };
  const airM = () => mulAll(T(st.air.x, 0, st.air.z), RY(st.air.yaw));
  function eyePos() { const c = st.cam; return [c.tgt[0] + Math.cos(c.pitch) * Math.cos(c.yaw) * c.dist, c.tgt[1] + Math.sin(c.pitch) * c.dist, c.tgt[2] + Math.cos(c.pitch) * Math.sin(c.yaw) * c.dist]; }
  let VP = I(), EYE = [0, 0, 0];

  function drawPart(p, M, mode) {
    gl.uniformMatrix4fv(prog.loc.uM, false, M);
    gl.uniform1f(prog.loc.uFlat, mode === "shadow" ? 2 : p.flat);
    gl.uniform1f(prog.loc.uAlpha, mode === "shadow" ? 0.3 : p.alpha);
    gl.uniform1f(prog.loc.uSpec, mode === "shadow" ? 0 : p.spec || 0); gl.uniform1f(prog.loc.uFres, mode === "shadow" ? 0 : p.fres || 0);
    gl.uniform3fv(prog.loc.uTint, mode === "shadow" ? [0.05, 0.06, 0.1] : p.tint || [1, 1, 1]);
    for (const [a, b] of [["aP", p.p], ["aN", p.n], ["aC", p.c]]) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(prog.at[a]); gl.vertexAttribPointer(prog.at[a], 3, gl.FLOAT, false, 0, 0); }
    gl.drawArrays(gl.TRIANGLES, 0, p.count);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    if (!paused) step(dt);
    render();
    if (API.onFrame) API.onFrame();
  }
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function step(dt) {
    st.t += dt;
    const p = st.prop; p.rpm += (p.target - p.rpm) * Math.min(1, dt * 1.4); p.ang += p.rpm * dt;
    st.shift += (st.shiftTo - st.shift) * Math.min(1, dt * 3);
    if (st.track && !st.fly) st.cam.tgt = [st.air.x + st.track[0], st.track[1], st.air.z + st.track[2]];
    st.latch += (st.latchTo - st.latch) * Math.min(1, dt * 5); st.panel += (st.panelTo - st.panel) * Math.min(1, dt * 3.2);
    if (st.fly) {
      const f = st.fly; f.k = Math.min(1, f.k + dt / f.dur); const e = ease(f.k), c = st.cam;
      c.yaw = f.a.yaw + (f.b.yaw - f.a.yaw) * e; c.pitch = f.a.pitch + (f.b.pitch - f.a.pitch) * e; c.dist = f.a.dist + (f.b.dist - f.a.dist) * e;
      c.tgt = f.a.tgt.map((v, i) => v + (f.b.tgt[i] - v) * e);
      if (f.k >= 1) { st.fly = null; f.done(); }
    }
    st.anims = st.anims.filter((a) => { a.k = Math.min(1, a.k + dt / a.dur); a.fn(ease(a.k)); if (a.k >= 1) { a.done(); return false; } return true; });
  }
  function render() {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(1.5, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.86, 0.68, 0.58, 1); gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    EYE = eyePos();
    const PR = persp(0.72, w / h, 0.2, 700); PR[9] = -st.shift; /* lens shift: lifts the picture so panels at the bottom never cover the subject */
    VP = mul(PR, look(EYE, st.cam.tgt));
    gl.uniformMatrix4fv(prog.loc.uVP, false, VP); gl.uniform3fv(prog.loc.uEye, EYE); gl.uniform3fv(prog.loc.uSun, SUN);
    const A = airM();
    /* per-part matrices */
    parts.prop.m = mulAll(A, T(4.56, 1.55, 0), RX(st.prop.ang));
    if (parts.spinner) parts.spinner.m = parts.prop.m;
    parts.disc.m = parts.prop.m; parts.disc.on = st.prop.rpm > 14; parts.disc.alpha = Math.min(0.26, (st.prop.rpm - 14) / 90);
    parts.prop.alpha = 1; parts.prop.on = st.prop.rpm < 40;
    parts.streamer.m = mulAll(A, T(1.9, wingY(-3.6) - 0.13, -3.6), RX(Math.sin(st.t * 2.1) * 0.22 + 0.1), RZ(Math.sin(st.t * 1.3) * 0.12 - 0.15));
    /* latch and door sit on the skin: with the modelled airframe their hinge points and tilts come from the mesh file */
    const LA = ANC.latch || { p: [3.15, 1.62, 0.575], ry: 0, rx: 0 }, DA = ANC.door || { p: [-3.0, 1.52, -0.345], ry: 0 };
    parts.latch.m = mulAll(A, T(LA.p[0], LA.p[1], LA.p[2]), RY(LA.ry), RX(LA.rx - st.latch * 1.25));
    parts.door.m = mulAll(A, T(DA.p[0], DA.p[1], DA.p[2]), RY(DA.ry), RX(-st.panel * 1.75));
    parts.socket.on = st.socketIn && st.panel > 0.04;
    for (const k in parts) if (parts[k].air && !parts[k].own) parts[k].m = A;
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    /* sky follows the eye so it never clips */
    gl.depthMask(false); drawPart(parts.sky, T(EYE[0], 0, EYE[2])); gl.depthMask(true);
    drawPart(parts.env, I());
    /* planar shadows on the apron, drawn once per pixel through the stencil buffer */
    const L = SUN, sh = new Float32Array([1, 0, 0, 0, -L[0] / L[1], 0, -L[2] / L[1], 0, 0, 0, 1, 0, 0, 0.02, 0, 1]);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    for (const k in parts) { const p = parts[k]; if (p.on && p.shadow && k !== "disc") drawPart(p, mul(sh, p.m), "shadow"); }
    gl.disable(gl.STENCIL_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    for (const k in parts) { const p = parts[k]; if (p.on && p.air && p.alpha >= 1) drawPart(p, p.m); }
    gl.enable(gl.BLEND); gl.depthMask(false);
    for (const k in parts) { const p = parts[k]; if (p.on && p.air && p.alpha < 1) drawPart(p, p.m); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  /* ---------------- inspection stations ---------------- */
  /* Each station is a camera pose. yaw is the direction from the target to the eye (0 = in front of the nose, +PI/2 = off the right wing). */
  const STN = {
    wide: { tgt: [0, 1.3, 0], yaw: -2.25, pitch: 0.2, dist: 17.5 },
    nose: { tgt: [4.3, 1.45, 0], yaw: -0.5, pitch: 0.1, dist: 4.6 },
    pitot: { tgt: [1.75, 1.2, -3.6], yaw: -0.95, pitch: 0.02, dist: 2.3 },
    lwheel: { tgt: [0.3, 0.42, -1.3], yaw: -1.2, pitch: 0.16, dist: 2.9 },
    lwing: { tgt: [0.6, 1.3, -2.3], yaw: -1.9, pitch: 0.62, dist: 3.4 },
    tail: { tgt: [-3.0, 1.7, -0.4], yaw: -1.75, pitch: 0.1, dist: 2.6 },
    rwheel: { tgt: [0.75, 0.3, 1.75], yaw: 1.15, pitch: 0.42, dist: 2.6 },
    cowl: { tgt: [3.15, 1.5, 0.56], yaw: 1.08, pitch: -0.1, dist: 2.0 },
    nosegear: { tgt: [3.4, 0.5, 0], yaw: 0.7, pitch: 0.12, dist: 3.0 },
    walk_nose: { tgt: [3.6, 0.2, 0.3], yaw: -0.35, pitch: 0.5, dist: 8.5 },
    walk_left: { tgt: [0.6, 0.2, -4.8], yaw: -1.45, pitch: 0.5, dist: 9 },
    walk_tail: { tgt: [-3.8, 0.2, 0.5], yaw: 2.9, pitch: 0.5, dist: 8.5 },
    walk_right: { tgt: [1.2, 0.2, 4.4], yaw: 1.5, pitch: 0.5, dist: 9 },
    release: { tgt: [0.5, 1.4, 0], yaw: -0.75, pitch: 0.16, dist: 13 },
    takeoff: { tgt: [6, 2.0, -6], yaw: 2.6, pitch: 0.12, dist: 20 },
  };
  function shortest(a, b) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d; }

  /* ---------------- public API ---------------- */
  const API = {
    ok: false, onFrame: null, stations: STN,
    init(cv) {
      canvas = cv;
      try {
        gl = cv.getContext("webgl", { antialias: true, stencil: true, alpha: false, powerPreference: "low-power" });
        if (!gl) return false;
        compile();
        part("sky", buildSky(), { air: false, shadow: false, flat: 1 });
        part("env", buildEnv(), { air: false, shadow: false });
        part("body", hasMesh("body") ? meshPart("body") : buildBody(), { spec: hasMesh("body") ? 0.3 : 0 });
        if (hasMesh("glass")) part("glass", meshPart("glass"), { alpha: 0.3, spec: 1.1, fres: 1, shadow: false });
        part("prop", hasMesh("prop") ? meshPart("prop") : buildProp(), { own: true, spec: hasMesh("prop") ? 0.45 : 0 });
        if (hasMesh("spinner")) part("spinner", meshPart("spinner"), { own: true, spec: 0.5 }); /* stays in view when the blades blur into the disc */
        part("disc", buildDisc(), { own: true, alpha: 0.2, flat: 1, shadow: false });
        part("chocks", chockMesh());
        part("cover", pitotCover());
        part("streamer", streamer(), { own: true });
        part("rag", ragMesh());
        part("bolt", boltMesh(), { air: true });
        part("latch", latchMesh(), { own: true });
        part("cavity", hasMesh("cavity") ? meshPart("cavity") : tailCavity(), { shadow: false });
        part("socket", socketMesh(), { shadow: false });
        part("door", hasMesh("door") ? meshPart("door") : tailPanel(), { own: true, shadow: false, spec: hasMesh("door") ? 0.3 : 0 });
        for (const id in ITEMS) part("fod_" + id, itemMesh(id), { own: true, on: false });
        API.ok = true;
        cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); API.stop(); });
        bindOrbit(cv);
        return true;
      } catch (e) { console.warn("3D unavailable:", e.message); return false; }
    },
    start() { if (!API.ok || running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); },
    pause(v) { paused = v; },
    snap(name) { const s = STN[name]; st.cam = { yaw: s.yaw, pitch: s.pitch, dist: s.dist, tgt: s.tgt.slice() }; st.fly = null; },
    flyTo(name, ms = 1600) {
      const s = typeof name === "string" ? STN[name] : name;
      return new Promise((res) => {
        const a = { yaw: st.cam.yaw, pitch: st.cam.pitch, dist: st.cam.dist, tgt: st.cam.tgt.slice() };
        st.fly = { a, b: { yaw: shortest(a.yaw, s.yaw), pitch: s.pitch, dist: s.dist, tgt: s.tgt.slice() }, k: 0, dur: Math.max(0.01, ms / 1000), done: res };
      });
    },
    show(name, on) { if (parts[name]) parts[name].on = on; },
    latch(open) { st.latchTo = open ? 1 : 0; },
    panel(open) { st.panelTo = open ? 1 : 0; },
    prop(rpm) { st.prop.target = rpm; },
    socket(v) { st.socketIn = v; },
    shift(v, now) { st.shiftTo = v; if (now) st.shift = v; },
    track(off) { st.track = off; },
    items: ITEMS,
    walkItems(on) { for (const id in ITEMS) parts["fod_" + id].on = on; },
    /* what is under a click, for the FOD walk: nearest item or fixture within reach of the pointer */
    pick(x, y) {
      let best = null;
      const test = (kind, id, p, reach) => { const s = API.project(p); if (!s.front) return; const d = Math.hypot(s.x - x, s.y - y); if (d < reach && (!best || d / reach < best.score)) best = { kind, id, score: d / reach }; };
      for (const id in ITEMS) if (parts["fod_" + id].on) test("find", id, ITEMS[id], 34);
      for (const id in DECOYS) if (id !== "cover" || parts.cover.on) DECOYS[id].forEach((p) => test("leave", id, p, 44));
      return best;
    },
    orbit(on) { st.orbit = on; canvas.classList.toggle("orbit", on); },
    /* animate the aircraft: {x,z,yaw} over ms */
    move(to, ms) {
      return new Promise((res) => {
        const a = Object.assign({}, st.air), b = Object.assign({}, a, to);
        st.anims.push({ k: 0, dur: Math.max(0.01, ms / 1000), fn: (e) => { st.air.x = a.x + (b.x - a.x) * e; st.air.z = a.z + (b.z - a.z) * e; st.air.yaw = a.yaw + (b.yaw - a.yaw) * e; }, done: res });
      });
    },
    place(to) { Object.assign(st.air, to); },
    reset() {
      st.air = { x: 0, z: 0, yaw: 0 }; st.prop.target = 0; st.prop.rpm = 0; st.track = null; st.shiftTo = 0; API.walkItems(false); st.latchTo = st.latch = 1; st.panelTo = st.panel = 0; st.anims = []; st.socketIn = true;
      for (const k of ["chocks", "cover", "streamer", "rag", "bolt"]) parts[k] && (parts[k].on = true);
    },
    /* project a point in aircraft space to stage pixels (for HTML markers) */
    project(p, world) {
      const w = world ? p : xf(airM(), p), x = VP[0] * w[0] + VP[4] * w[1] + VP[8] * w[2] + VP[12], y = VP[1] * w[0] + VP[5] * w[1] + VP[9] * w[2] + VP[13], ww = VP[3] * w[0] + VP[7] * w[1] + VP[11] * w[2] + VP[15];
      return { x: (x / ww * 0.5 + 0.5) * canvas.clientWidth, y: (1 - (y / ww * 0.5 + 0.5)) * canvas.clientHeight, front: ww > 0 };
    },
    nudge(dyaw, dpitch, dzoom) { const c = st.cam; if (st.fly) return; c.yaw += dyaw; c.pitch = Math.max(0.02, Math.min(1.2, c.pitch + dpitch)); c.dist = Math.max(2, Math.min(26, c.dist * (1 + dzoom))); },
    state: st,
  };
  function bindOrbit(cv) {
    let drag = null;
    cv.addEventListener("pointerdown", (e) => { if (!st.orbit) return; drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener("pointermove", (e) => { if (!drag || !st.orbit) return; API.nudge((e.clientX - drag.x) * 0.006, (e.clientY - drag.y) * 0.004, 0); drag = { x: e.clientX, y: e.clientY }; });
    cv.addEventListener("pointerup", () => (drag = null)); cv.addEventListener("pointercancel", () => (drag = null));
    cv.addEventListener("wheel", (e) => { if (!st.orbit) return; e.preventDefault(); API.nudge(0, 0, e.deltaY > 0 ? 0.08 : -0.08); }, { passive: false });
  }
  window.AIR = API;
})();
