/* =========================================================
   THE WAY — app logic + road renderer
   ---------------------------------------------------------
   Open with ?demo to use a separate save with sample history
   and fast time (1 build hour = 3 s, prayer = 20 s).
   ========================================================= */
(() => {
  'use strict';

  /* ---------------- config ---------------- */

  const VERSION = '1.0'; // see ROADMAP.md: stage = major, progress within a stage = minor
  window.THE_WAY_VERSION = VERSION;

  const qs = new URLSearchParams(location.search);
  const DEMO = qs.has('demo');
  const STORE_KEY = DEMO ? 'theway.demo.v1' : 'theway.v1';
  const HOUR_MS = DEMO ? 3000 : 3600000;
  const PRAYER_MS = DEMO ? 20000 : 7 * 60000;
  const HOLD_MS = 1200;

  // world geometry (world units ~ metres)
  const ROAD_W = 3.4;
  const HALF = ROAD_W / 2;
  const CURB = 0.26;
  const SEG_L = 8;            // one day of road
  const ROW_L = 0.5;          // brick length along the road
  const ROWS = SEG_L / ROW_L;
  const COLS = 4;
  const BRICK_W = ROAD_W / COLS;
  const Z0 = 8;               // distance from camera to the near edge of today's segment
  const Z_NEAR = 1.2;
  const Z_FAR = 230;
  const CELL = 2;             // scenery cell length

  const PHRASES = [
    'This is the beginning of your lifelong journey.',
    'One stone at a time.',
    'Make straight the path.',
    'Walk in the light.',
    'His mercies are new every morning.',
    'Every stone is a choice.',
    'Prepare the way.',
    'Blessed are the pure in heart.',
    'Run with endurance.',
    'Today is a new stone.',
  ];
  const AFFIRM = [
    'Stand firm.',
    'Keep building.',
    'Walk in the light.',
    'Guard your heart.',
    'You are not alone.',
    'Hold the line.',
    'Flee, and stand.',
    'Blessed are the pure in heart.',
  ];

  /* ---------------- helpers ---------------- */

  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(...n) {
    let h = 2166136261;
    for (const v of n) { h ^= v | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; }
    return h >>> 0;
  }
  function roman(n) {
    const m = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
      [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '';
    for (const [v, r] of m) while (n >= v) { s += r; n -= v; }
    return s;
  }

  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dayKey(d); };

  /* ---------------- state ---------------- */

  let state = load();
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && s.days) return s;
    } catch (e) { /* ignore */ }
    return { start: null, days: {} };
  }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  if (DEMO && !state.start) seedDemo();
  function seedDemo() {
    const today = dayKey(new Date());
    const pattern = 'bbbbxbbrbbb-bbbrbbxb'; // b built · x broken · r restored · - missed
    state.start = addDays(today, -pattern.length);
    [...pattern].forEach((c, i) => {
      if (c === '-') return;
      const k = addDays(state.start, i);
      const t = parseKey(k).getTime() + 7 * 3600e3;
      state.days[k] = { status: c === 'b' ? 'built' : c === 'x' ? 'broken' : 'restored', start: t, hours: 12 };
    });
    save();
  }

  let todayKey = dayKey(new Date());
  let tIdx = 0;
  const keyCache = new Map();
  const originKey = () => state.start || todayKey;
  function keyAt(idx) {
    let k = keyCache.get(idx);
    if (!k) { k = addDays(originKey(), idx); keyCache.set(idx, k); }
    return k;
  }
  function refresh() {
    todayKey = dayKey(new Date());
    keyCache.clear();
    tIdx = daysBetween(originKey(), todayKey);
  }
  refresh();

  function buildEnd(d) { return d.start + d.hours * HOUR_MS; }
  function kindOf(idx, now) {
    const d = state.days[keyAt(idx)];
    if (!d) return idx === tIdx ? 'site' : 'gap';
    if (d.status === 'building') return now >= buildEnd(d) ? 'pure' : 'building';
    if (d.status === 'built') return 'pure';
    return d.status; // broken | restored
  }
  function progressOf(d, now) { return clamp((now - d.start) / (d.hours * HOUR_MS), 0, 1); }
  function brokenTarget() {
    for (let i = tIdx; i >= 0; i--) {
      const d = state.days[keyAt(i)];
      if (d && d.status === 'broken') return i;
    }
    return -1;
  }

  /* ---------------- DOM ---------------- */

  const app = $('#app');
  const canvas = $('#world');
  const ctx = canvas.getContext('2d');
  const crossEl = $('#cross');
  const controls = $('#controls');
  const dayLabel = $('#day-label');
  const phraseEl = $('#phrase');
  const toastEl = $('#toast');
  const tagEl = $('#tag');
  const toTodayEl = $('#to-today');
  const menuEl = $('#road-menu');
  const rebuildEl = $('#rebuild');
  const prayerEl = $('#prayer');
  const timerEl = $('#timer');
  const timerArc = $('#timer-arc');
  const flashEl = $('#flash');
  const introEl = $('#intro');
  const buildBtn = $('#btn-build');

  /* ---------------- projection ---------------- */

  let W = 0, H = 0, DPR = 1, HY = 0, D = 0, F = 0, K = 0, CX = 0;
  let groundGrad, fogGrad, hills = [];

  function resize() {
    const r = app.getBoundingClientRect();
    W = r.width; H = r.height;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    HY = Math.round(H * 0.42);
    D = H - HY;
    CX = W / 2;
    F = Math.min(W * 1.05, D * 1.0);
    K = 0.6 * D * Z0; // today's near edge sits 60% down the ground area
    app.style.setProperty('--horizon', HY + 'px');
    app.style.setProperty('--travel', (W + 40) + 'px');

    groundGrad = ctx.createLinearGradient(0, HY, 0, H);
    groundGrad.addColorStop(0, '#b9cfa2');
    groundGrad.addColorStop(0.08, '#9dc07f');
    groundGrad.addColorStop(0.35, '#77a957');
    groundGrad.addColorStop(1, '#4b8436');

    fogGrad = ctx.createLinearGradient(0, HY - 30, 0, HY + D * 0.2);
    fogGrad.addColorStop(0, 'rgba(228,239,242,0)');
    fogGrad.addColorStop(0.27, 'rgba(228,239,242,.92)');
    fogGrad.addColorStop(0.45, 'rgba(222,236,228,.55)');
    fogGrad.addColorStop(1, 'rgba(222,236,228,0)');

    const hr = mulberry32(42);
    const ph = [hr() * 6, hr() * 6, hr() * 6, hr() * 6];
    hills = [];
    for (let layer = 0; layer < 2; layer++) {
      const pts = [];
      for (let x = -10; x <= W + 10; x += 6) {
        const u = x / W;
        const h = layer === 0
          ? 26 + 14 * Math.sin(u * 5.1 + ph[0]) + 9 * Math.sin(u * 11.3 + ph[1])
          : 14 + 10 * Math.sin(u * 7.4 + ph[2]) + 5 * Math.sin(u * 17.9 + ph[3]);
        pts.push(x, HY - h * (H / 800));
      }
      hills.push(pts);
    }
    positionPhrase();
  }

  const proj = (x, z) => [CX + F * x / z, HY + K / z];

  function quadPath(x0, x1, z0, z1) {
    const i0 = 1 / z0, i1 = 1 / z1;
    ctx.beginPath();
    ctx.moveTo(CX + F * x0 * i0, HY + K * i0);
    ctx.lineTo(CX + F * x1 * i0, HY + K * i0);
    ctx.lineTo(CX + F * x1 * i1, HY + K * i1);
    ctx.lineTo(CX + F * x0 * i1, HY + K * i1);
    ctx.closePath();
  }
  function fillQuad(x0, x1, z0, z1, style) {
    if (z1 <= Z_NEAR || z0 >= Z_FAR) return;
    z0 = Math.max(z0, Z_NEAR); z1 = Math.min(z1, Z_FAR);
    if (z1 <= z0) return;
    ctx.fillStyle = style;
    quadPath(x0, x1, z0, z1);
    ctx.fill();
  }
  function ellipse(x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function circle(x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    ctx.fill();
  }

  /* ---------------- camera ---------------- */

  let scroll = 0, scrollVel = 0, scrollTarget = null;
  let camZ = 0;
  const baseCam = () => tIdx * SEG_L - Z0;
  const maxScroll = () => Math.max(0, tIdx * SEG_L);

  function stepCamera(dt) {
    if (!drag) {
      if (scrollTarget !== null) {
        scroll = lerp(scroll, scrollTarget, 1 - Math.exp(-dt * 0.0045));
        if (Math.abs(scroll - scrollTarget) < 0.01) { scroll = scrollTarget; scrollTarget = null; }
      } else if (Math.abs(scrollVel) > 0.00005) {
        scroll += scrollVel * dt;
        scrollVel *= Math.exp(-dt * 0.0035);
        if (scroll < 0 || scroll > maxScroll()) scrollVel = 0;
      }
    }
    scroll = clamp(scroll, 0, maxScroll());
    camZ = baseCam() - scroll;
    const away = scroll > SEG_L * 0.6;
    toTodayEl.classList.toggle('show', away);
    controls.classList.toggle('away', away);
  }

  /* ---------------- segment layouts (deterministic per day) ---------------- */

  const layoutCache = new Map();
  function layout(idx) {
    let L = layoutCache.get(idx);
    if (L) return L;
    const r = mulberry32(hash(idx, 7919));
    const burns = [];
    const nb = 2 + (r() * 2 | 0);
    for (let i = 0; i < nb; i++) burns.push({ x: (r() - 0.5) * ROAD_W * 0.8, z: 0.8 + r() * (SEG_L - 1.6), r: 1.0 + r() * 1.5 });

    const bricks = [];
    for (let row = 0; row < ROWS; row++) {
      const off = (row % 2) ? BRICK_W / 2 : 0;
      for (let c = 0; ; c++) {
        const x0 = -HALF - off + c * BRICK_W;
        if (x0 >= HALF - 0.001) break;
        const b = {
          r: row,
          x0: Math.max(x0, -HALF), x1: Math.min(x0 + BRICK_W, HALF),
          z0: row * ROW_L, z1: (row + 1) * ROW_L,
          a: r(), b: r(), c: r(),
          missing: r() < 0.17,
          j: [(r() - 0.5) * 0.1, (r() - 0.5) * 0.1, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08],
        };
        const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
        let burn = 0, md = 1e9;
        for (const bn of burns) {
          const dd = Math.hypot(cx - bn.x, cz - bn.z);
          md = Math.min(md, dd);
          burn = Math.max(burn, clamp(1 - dd / (bn.r * 1.3), 0, 1));
        }
        b.burn = burn;
        b.order = clamp(md / 5, 0, 1) * 0.8 + b.a * 0.2;
        bricks.push(b);
      }
    }

    const cracks = [];
    const nc = 5 + (r() * 3 | 0);
    for (let i = 0; i < nc; i++) {
      let x = (r() - 0.5) * ROAD_W, z = r() * SEG_L, ang = r() * Math.PI * 2;
      const pts = [x, z];
      const steps = 5 + (r() * 7 | 0);
      for (let s = 0; s < steps; s++) {
        ang += (r() - 0.5) * 1.1;
        x = clamp(x + Math.cos(ang) * 0.38, -HALF, HALF);
        z = clamp(z + Math.sin(ang) * 0.38, 0, SEG_L);
        pts.push(x, z);
      }
      cracks.push(pts);
    }

    const curbChunks = [];
    for (let z = 0; z < SEG_L; z += 0.8) curbChunks.push({ z, l: r(), rr: r() });

    L = { bricks, burns, cracks, curbChunks, embers: bricks.filter((b) => !b.missing && b.c > 0.94) };
    layoutCache.set(idx, L);
    if (layoutCache.size > 400) layoutCache.clear();
    return L;
  }

  /* ---------------- scenery ---------------- */

  const FLOWERS = ['#fff6e8', '#ffe27a', '#f7b8c8', '#c8b6ff', '#ffffff', '#ffd1a1'];
  const cellCache = new Map();
  function green(r, h0 = 92, h1 = 128, l0 = 26, l1 = 38) {
    const h = h0 + r() * (h1 - h0), s = 38 + r() * 18, l = l0 + r() * (l1 - l0);
    return {
      c: `hsl(${h | 0},${s | 0}%,${l | 0}%)`,
      d: `hsl(${(h + 6) | 0},${(s + 4) | 0}%,${(l - 8) | 0}%)`,
      l: `hsl(${(h - 10) | 0},${(s + 6) | 0}%,${(l + 13) | 0}%)`,
    };
  }
  function cellObjs(c) {
    let l = cellCache.get(c);
    if (l) return l;
    const r = mulberry32(hash(c, 991));
    l = [];
    const z0 = c * CELL;
    const edge = HALF + CURB;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        l.push({ k: 'tuft', x: side * (edge + 0.12 + r() * 7), z: z0 + r() * CELL,
          h: 0.12 + r() * 0.16, lean: r() - 0.5,
          c: `hsl(${(92 + r() * 34) | 0},${(40 + r() * 22) | 0}%,${(24 + r() * 16) | 0}%)` });
      }
      if (r() < 0.5) l.push({ k: 'flower', x: side * (edge + 0.25 + r() * 5), z: z0 + r() * CELL, c: FLOWERS[(r() * FLOWERS.length) | 0], n: 2 + (r() * 3 | 0), sd: r() });
      if (r() < 0.26) l.push({ k: 'bush', x: side * (edge + 0.9 + r() * 6), z: z0 + r() * CELL, s: 0.32 + r() * 0.3, g: green(r) });
      if (r() < 0.34) {
        const cy = r() < 0.32;
        l.push({ k: cy ? 'cypress' : 'tree', x: side * (edge + 2.2 + r() * 11), z: z0 + r() * CELL,
          h: cy ? 2.6 + r() * 1.8 : 0.9 + r() * 0.6, cr: 0.85 + r() * 0.65,
          g: cy ? green(r, 120, 145, 18, 26) : green(r) });
      }
      if (r() < 0.09) l.push({ k: 'rock', x: side * (edge + 0.5 + r() * 6), z: z0 + r() * CELL, s: 0.15 + r() * 0.2 });
    }
    cellCache.set(c, l);
    if (cellCache.size > 4000) cellCache.clear();
    return l;
  }

  /* ---------------- particles & animations ---------------- */

  const parts = [];
  function spawn(kind, x, y, z, opts = {}) {
    if (parts.length > 500) return;
    const r = Math.random;
    const p = { kind, x, y, z, vx: (r() - 0.5) * 0.4, vy: 0.3 + r() * 0.6, vz: (r() - 0.5) * 0.4,
      life: 1, decay: 0.0006 + r() * 0.0006, size: 0.03 + r() * 0.05, ...opts };
    parts.push(p);
  }
  function burst(kind, idx, n, opts) {
    const wz = idx * SEG_L;
    for (let i = 0; i < n; i++) spawn(kind, (Math.random() - 0.5) * ROAD_W, Math.random() * 0.2, wz + Math.random() * SEG_L, opts);
  }
  function stepParticles(dt) {
    const s = dt / 1000;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx * s; p.y += p.vy * s; p.z += p.vz * s;
      if (p.kind === 'smoke') { p.vx *= 0.99; p.size += 0.08 * s; }
      p.life -= p.decay * dt;
      if (p.life <= 0) parts.splice(i, 1);
    }
  }

  const anims = [];
  let shakeUntil = 0;
  function stepAnims(now) {
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i];
      a.p = clamp((now - a.t0) / a.dur, 0, 1);
      if (a.p >= 1 && now - a.t0 > a.dur + 50) anims.splice(i, 1);
    }
  }

  /* ---------------- rendering ---------------- */

  function render(now, t) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const pn = performance.now();
    if (pn < shakeUntil) {
      const m = (shakeUntil - pn) / 600 * 7;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    drawHills();
    ctx.fillStyle = groundGrad;
    ctx.fillRect(-10, HY, W + 20, D + 10);
    drawGroundBands();

    const hasToday = !!state.days[todayKey];
    drawTrail(-1e6, 0);
    drawTrail((tIdx + (hasToday ? 1 : 0)) * SEG_L, 1e7);

    const iFar = Math.min(tIdx, Math.floor((camZ + Z_FAR) / SEG_L));
    const iNear = Math.max(0, Math.floor((camZ + Z_NEAR) / SEG_L));
    for (let i = iFar; i >= iNear; i--) drawSegment(i, now, t);
    if (!hasToday) drawSite(t);

    drawObjects(iNear, iFar, t);
    ambient(iNear, iFar, now);

    ctx.fillStyle = fogGrad;
    ctx.fillRect(-10, HY - 30, W + 20, D * 0.2 + 30);

    drawParticles();
    drawBeam(now);
  }

  function drawHills() {
    const cols = ['#b6ccd0', '#a3c2a6'];
    hills.forEach((pts, li) => {
      ctx.fillStyle = cols[li];
      ctx.beginPath();
      ctx.moveTo(-10, HY + 2);
      for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.lineTo(W + 10, HY + 2);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawGroundBands() {
    const step = 1.6;
    let wz = Math.floor((camZ + Z_NEAR) / step) * step;
    for (; wz < camZ + 70; wz += step) {
      const z0 = Math.max(wz - camZ, Z_NEAR), z1 = wz + step - camZ;
      if (z1 <= z0) continue;
      const k = Math.round(wz / step);
      ctx.fillStyle = (k & 1) ? 'rgba(255,255,220,.035)' : 'rgba(0,40,0,.035)';
      const y0 = HY + K / z0, y1 = HY + K / z1;
      ctx.fillRect(0, y1, W, y0 - y1);
    }
  }

  function drawTrail(wzA, wzB) {
    const za = wzA - camZ, zb = wzB - camZ;
    fillQuad(-1.15, 1.15, za, zb, 'rgba(160,132,92,.16)');
    fillQuad(-0.7, 0.7, za, zb, 'rgba(160,132,92,.32)');
  }

  const BED = { pure: '#cbc3b1', laid: '#cbc3b1', building: '#c7ad80', broken: '#1f1813', restored: '#dcae48' };
  const CURB_C = { pure: '#f2eee4', building: '#dcd4c2', restored: '#f6dd92' };
  const FLAT = { pure: '#ece8dd', laid: '#ece8dd', building: '#c7ad80', broken: '#3a322c', restored: '#f3dc9c' };

  function brickColor(st, b, wz, t) {
    if (st === 'pure' || st === 'laid') {
      const sh = Math.pow(Math.max(0, Math.sin(t * 0.9 - wz * 0.2 + b.b * 2.4)), 14);
      return `hsl(${(38 + b.c * 10) | 0},${(10 + b.b * 8) | 0}%,${(88 + b.a * 7 + sh * 6).toFixed(1)}%)`;
    }
    if (st === 'restored') {
      const sh = Math.pow(Math.max(0, Math.sin(t * 1.1 - wz * 0.22 + b.b * 2.4)), 10);
      return `hsl(${(40 + b.c * 8) | 0},${(48 + b.b * 20) | 0}%,${(86 + b.a * 6 + sh * 7).toFixed(1)}%)`;
    }
    // broken
    const l = clamp(44 - b.a * 16 - b.burn * 30, 4, 60);
    return `hsl(${(18 + b.c * 14) | 0},${(5 + b.b * 7) | 0}%,${l.toFixed(1)}%)`;
  }

  function drawSegment(idx, now, t) {
    const wz0 = idx * SEG_L;
    const rz0 = wz0 - camZ, rz1 = rz0 + SEG_L;
    if (rz1 <= Z_NEAR || rz0 >= Z_FAR) return;
    const kind = kindOf(idx, now);
    if (kind === 'site') return;

    if (kind === 'gap') {
      fillQuad(-HALF * 0.85, HALF * 0.85, rz0, rz1, 'rgba(126,100,68,.5)');
      return;
    }

    const za = Math.max(rz0, Z_NEAR), zb = Math.min(rz1, Z_FAR);
    const pxH = K / za - K / zb;
    const L = layout(idx);
    const d = state.days[keyAt(idx)];
    const anim = anims.find((a) => a.idx === idx);
    let p = kind === 'building' ? progressOf(d, now) : 1;
    if (anim && anim.type === 'break' && anim.prev === 'building') p = anim.prevP;

    // ---- bed ----
    if (anim && anim.type === 'restore') {
      fillQuad(-HALF, HALF, rz0, rz1, BED.broken);
      fillQuad(-HALF, HALF, rz0, rz0 + SEG_L * clamp(anim.p * 1.1, 0, 1), BED.restored);
    } else if (anim && anim.type === 'break' && anim.prev === 'site') {
      // nothing underneath yet
    } else {
      fillQuad(-HALF, HALF, rz0, rz1, BED[kind]);
    }

    // ---- curbs ----
    drawCurbs(idx, kind, anim, p, rz0, rz1, L);

    // ---- bricks ----
    const ap = anim ? anim.p : 0;
    if (pxH < 12) {
      // far away: flat
      let st = kind;
      if (anim) st = anim.type === 'restore' ? (ap > 0.5 ? 'restored' : 'broken') : (ap > 0.5 ? 'broken' : anim.prev);
      if (st === 'building') {
        fillQuad(-HALF + 0.04, HALF - 0.04, rz0, rz0 + SEG_L * p, FLAT.laid);
      } else if (st !== 'site') {
        fillQuad(-HALF + 0.04, HALF - 0.04, rz0, rz1, FLAT[st]);
      }
    } else {
      const gx = 0.035, gz = 0.03;
      for (const b of L.bricks) {
        let bz0 = rz0 + b.z0, bz1 = rz0 + b.z1;
        if (bz1 <= Z_NEAR || bz0 >= Z_FAR) continue;
        let st = kind;
        if (anim) {
          if (anim.type === 'break') st = b.order < ap ? 'broken' : anim.prev;
          else st = (b.r / ROWS) * 0.85 + b.a * 0.15 < ap ? 'restored' : 'broken';
        }
        if (st === 'site') continue;
        if (st === 'building') {
          if (b.r >= Math.floor(p * ROWS)) continue;
          st = 'laid';
        }
        if (st === 'broken' && b.missing) continue;

        ctx.fillStyle = brickColor(st, b, wz0 + b.z0, t);
        if (st === 'broken') {
          const z0 = Math.max(bz0 + gz + b.j[2], Z_NEAR), z1 = Math.max(bz1 - gz + b.j[3], z0 + 0.01);
          const i0 = 1 / z0, i1 = 1 / z1;
          ctx.beginPath();
          ctx.moveTo(CX + F * (b.x0 + gx + b.j[0]) * i0, HY + K * i0);
          ctx.lineTo(CX + F * (b.x1 - gx + b.j[1]) * i0, HY + K * i0);
          ctx.lineTo(CX + F * (b.x1 - gx - b.j[0]) * i1, HY + K * i1);
          ctx.lineTo(CX + F * (b.x0 + gx - b.j[1]) * i1, HY + K * i1);
          ctx.closePath();
          ctx.fill();
        } else {
          bz0 = Math.max(bz0 + gz, Z_NEAR);
          bz1 = Math.min(bz1 - gz, Z_FAR);
          if (bz1 <= bz0) continue;
          quadPath(b.x0 + gx, b.x1 - gx, bz0, bz1);
          ctx.fill();
        }
      }
    }

    // ---- surface effects ----
    const isBroken = kind === 'broken' || (anim && anim.type === 'restore');
    if (isBroken && pxH >= 6) {
      const fade = anim ? (anim.type === 'break' ? ap : 1 - ap) : 1;
      if (fade > 0.01) drawDamage(L, rz0, fade, t);
    }

    if (kind === 'restored' || (anim && anim.type === 'restore')) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const a = (anim && anim.type === 'restore' ? ap : 1) * (0.13 + 0.06 * Math.sin(t * 1.6 + idx));
      fillQuad(-HALF - CURB, HALF + CURB, rz0, rz1, `rgba(255,200,110,${a.toFixed(3)})`);
      ctx.restore();
    }

    if (kind === 'building' && !anim) drawWorksite(rz0, rz1, p, t);
  }

  function drawCurbs(idx, kind, anim, p, rz0, rz1, L) {
    const e0 = HALF, e1 = HALF + CURB;
    let st = kind;
    if (anim) st = anim.type === 'restore' ? (anim.p > 0.5 ? 'restored' : 'broken') : (anim.p > 0.4 ? 'broken' : anim.prev);
    if (st === 'site') return;
    if (st === 'broken') {
      for (const ch of L.curbChunks) {
        if (ch.l < 0.3) continue;
        const z0 = rz0 + ch.z + 0.05, z1 = rz0 + ch.z + 0.75;
        const col = `hsl(20,6%,${(26 + ch.rr * 14) | 0}%)`;
        if (ch.rr > 0.25) fillQuad(-e1 - 0.03, -e0, z0, z1, col);
        if (ch.rr < 0.8) fillQuad(e0, e1 + 0.03, z0 + 0.2, z1 + 0.1, col);
      }
      return;
    }
    const zEnd = st === 'building' ? rz0 + SEG_L * p : rz1;
    const col = CURB_C[st] || CURB_C.pure;
    fillQuad(-e1, -e0, rz0, zEnd, col);
    fillQuad(e0, e1, rz0, zEnd, col);
    // curb outer face / shadow onto grass
    fillQuad(-e1 - 0.09, -e1, rz0, zEnd, 'rgba(30,50,20,.22)');
    fillQuad(e1, e1 + 0.12, rz0, zEnd, 'rgba(30,50,20,.28)');
    if (st === 'restored') {
      fillQuad(-e0 - 0.05, -e0, rz0, zEnd, '#e9b94c');
      fillQuad(e0, e0 + 0.05, rz0, zEnd, '#e9b94c');
    }
  }

  function drawDamage(L, rz0, fade, t) {
    ctx.save();
    ctx.globalAlpha = fade;
    // scorch
    for (const bn of L.burns) {
      const z = rz0 + bn.z;
      if (z <= Z_NEAR + 0.3 || z >= Z_FAR) continue;
      const [sx, sy] = proj(bn.x, z);
      const rr = bn.r * F / z;
      const squash = Math.max(0.05, K / (F * z));
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, squash);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rr);
      g.addColorStop(0, 'rgba(6,3,1,.8)');
      g.addColorStop(0.55, 'rgba(22,12,5,.4)');
      g.addColorStop(1, 'rgba(22,12,5,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // cracks
    ctx.strokeStyle = 'rgba(8,5,3,.9)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const c of L.cracks) {
      const zz = rz0 + c[1];
      if (zz <= Z_NEAR) continue;
      ctx.lineWidth = Math.max(0.6, 0.045 * F / zz);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < c.length; i += 2) {
        const z = rz0 + c[i + 1];
        if (z <= Z_NEAR) { started = false; continue; }
        const x = CX + F * c[i] / z, y = HY + K / z;
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // smouldering bricks
    ctx.globalCompositeOperation = 'lighter';
    for (const b of L.embers) {
      const z0 = rz0 + b.z0 + 0.05, z1 = rz0 + b.z1 - 0.05;
      if (z0 <= Z_NEAR) continue;
      const a = (0.1 + 0.08 * Math.sin(t * 2.3 + b.a * 9)) * fade;
      fillQuad(b.x0 + 0.06, b.x1 - 0.06, z0, z1, `rgba(255,80,20,${a.toFixed(3)})`);
    }
    ctx.restore();
  }

  function drawWorksite(rz0, rz1, p, t) {
    const fz = rz0 + SEG_L * p;
    const e = HALF + CURB;
    // string lines
    ctx.strokeStyle = 'rgba(255,255,255,.6)';
    ctx.lineWidth = 1;
    for (const sx of [-e, e]) {
      const a = Math.max(fz, Z_NEAR), b = Math.min(rz1, Z_FAR);
      if (b <= a) continue;
      const p0 = proj(sx, a), p1 = proj(sx, b);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1] - 0.25 * F / a); ctx.lineTo(p1[0], p1[1] - 0.25 * F / b); ctx.stroke();
    }
    // stakes
    for (const z of [fz, rz1]) {
      if (z <= Z_NEAR) continue;
      for (const sx of [-e, e]) {
        const [x, y] = proj(sx, z);
        const s = F / z;
        ctx.fillStyle = '#8a6236';
        ctx.fillRect(x - Math.max(1, s * 0.03), y - s * 0.32, Math.max(2, s * 0.06), s * 0.32);
      }
    }
    // the laying edge glows
    if (fz > Z_NEAR && fz < Z_FAR) {
      const a = 0.45 + 0.3 * Math.sin(t * 2.6);
      const [x0, y] = proj(-HALF, fz), [x1] = proj(HALF, fz);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255,214,140,${a.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 0.09 * F / fz);
      ctx.shadowColor = 'rgba(255,210,120,.9)';
      ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.restore();
    }
  }

  function drawSite(t) {
    const rz0 = tIdx * SEG_L - camZ, rz1 = rz0 + SEG_L;
    if (rz1 <= Z_NEAR || rz0 >= Z_FAR) return;
    const za = Math.max(rz0, Z_NEAR), zb = Math.min(rz1, Z_FAR);
    const e = HALF + CURB;
    const a = 0.5 + 0.3 * Math.sin(t * 2);
    fillQuad(-e, e, za, zb, `rgba(255,250,232,${(a * 0.16).toFixed(3)})`);
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -t * 10;
    ctx.strokeStyle = `rgba(255,252,240,${(a * 0.9).toFixed(3)})`;
    ctx.lineWidth = 1.6;
    ctx.shadowColor = 'rgba(255,240,200,.8)';
    ctx.shadowBlur = 8;
    quadPath(-e, e, za, zb);
    ctx.stroke();
    ctx.restore();
    for (const z of [za, zb]) {
      for (const sx of [-e, e]) {
        const [x, y] = proj(sx, z);
        const s = F / z;
        ctx.fillStyle = '#8a6236';
        ctx.fillRect(x - Math.max(1, s * 0.03), y - s * 0.34, Math.max(2, s * 0.06), s * 0.34);
      }
    }
  }

  const objs = [];
  function drawObjects(iNear, iFar, t) {
    objs.length = 0;
    const c0 = Math.floor((camZ + Z_NEAR) / CELL), c1 = Math.floor((camZ + 150) / CELL);
    for (let c = c0; c <= c1; c++) {
      for (const o of cellObjs(c)) {
        const rz = o.z - camZ;
        if (rz <= Z_NEAR) continue;
        if (o.k === 'tuft' && rz > 38) continue;
        if (o.k === 'flower' && rz > 55) continue;
        objs.push(o);
      }
    }
    for (let i = Math.max(0, iNear); i <= iFar; i++) {
      objs.push({ k: 'mile', x: HALF + CURB + 0.45, z: i * SEG_L + 0.5, idx: i });
    }
    objs.sort((a, b) => b.z - a.z);
    for (const o of objs) {
      const rz = o.z - camZ;
      if (rz <= Z_NEAR) continue;
      drawObj(o, rz, t);
    }
  }

  function shadow(sx, sy, rx, rz) {
    ctx.fillStyle = 'rgba(20,50,10,.22)';
    ellipse(sx, sy, rx, rx * Math.max(0.08, K / (F * rz)));
  }

  function drawObj(o, rz, t) {
    const s = F / rz;
    const sx = CX + o.x * s, sy = HY + K / rz;
    if (sx < -250 || sx > W + 250) return;
    switch (o.k) {
      case 'tuft': {
        if (s < 7) return;
        ctx.strokeStyle = o.c;
        ctx.lineWidth = Math.max(1, s * 0.022);
        ctx.lineCap = 'round';
        const sway = Math.sin(t * 1.4 + o.z) * 0.03;
        ctx.beginPath();
        for (let i = -1; i <= 1; i++) {
          ctx.moveTo(sx + i * s * 0.035, sy);
          ctx.lineTo(sx + (i * 0.07 + o.lean * 0.12 + sway) * s, sy - o.h * s * (i === 0 ? 1 : 0.75));
        }
        ctx.stroke();
        return;
      }
      case 'flower': {
        if (s < 6) return;
        const rr = Math.max(1, s * 0.035);
        for (let i = 0; i < o.n; i++) {
          const fx = sx + (i - o.n / 2) * s * 0.09 + o.sd * s * 0.05;
          const fy = sy - s * (0.12 + ((i * 37 + o.sd * 10) % 7) * 0.012);
          ctx.strokeStyle = 'rgba(60,110,40,.8)';
          ctx.lineWidth = Math.max(0.6, s * 0.01);
          ctx.beginPath(); ctx.moveTo(fx, sy); ctx.lineTo(fx, fy); ctx.stroke();
          ctx.fillStyle = o.c;
          circle(fx, fy, rr);
        }
        return;
      }
      case 'bush': {
        const R = o.s * s;
        if (R < 1) return;
        shadow(sx + R * 0.4, sy, R * 1.3, rz);
        ctx.fillStyle = o.g.d;
        circle(sx - R * 0.6, sy - R * 0.55, R * 0.75);
        circle(sx + R * 0.6, sy - R * 0.5, R * 0.72);
        ctx.fillStyle = o.g.c;
        circle(sx, sy - R * 0.85, R * 0.9);
        ctx.fillStyle = o.g.l;
        circle(sx - R * 0.3, sy - R * 1.15, R * 0.4);
        return;
      }
      case 'tree': {
        const R = o.cr * s;
        const top = sy - (o.h + o.cr * 0.8) * s;
        if (R < 1.4) { ctx.fillStyle = o.g.d; circle(sx, top, Math.max(0.8, R)); return; }
        shadow(sx + R * 0.7, sy, R * 1.2, rz);
        ctx.fillStyle = '#6a4b2e';
        ctx.fillRect(sx - 0.08 * s, sy - (o.h + 0.3) * s, 0.16 * s, (o.h + 0.3) * s);
        ctx.fillStyle = o.g.d;
        circle(sx - R * 0.45, top + R * 0.25, R * 0.72);
        circle(sx + R * 0.5, top + R * 0.2, R * 0.74);
        circle(sx, top - R * 0.2, R * 0.86);
        ctx.fillStyle = o.g.c;
        circle(sx - R * 0.18, top - R * 0.3, R * 0.62);
        ctx.fillStyle = o.g.l;
        circle(sx - R * 0.38, top - R * 0.48, R * 0.3);
        return;
      }
      case 'cypress': {
        const hh = o.h * s, ww = 0.36 * s;
        if (ww < 0.8) { ctx.fillStyle = o.g.d; ellipse(sx, sy - hh * 0.5, 0.8, Math.max(1, hh * 0.5)); return; }
        shadow(sx + ww, sy, ww * 1.6, rz);
        ctx.fillStyle = '#5c4128';
        ctx.fillRect(sx - 0.05 * s, sy - 0.3 * s, 0.1 * s, 0.3 * s);
        ctx.fillStyle = o.g.d;
        ellipse(sx, sy - 0.2 * s - hh * 0.5, ww, hh * 0.5);
        ctx.fillStyle = o.g.c;
        ellipse(sx - ww * 0.28, sy - 0.2 * s - hh * 0.56, ww * 0.55, hh * 0.4);
        return;
      }
      case 'rock': {
        const R = o.s * s;
        if (R < 1) return;
        shadow(sx + R * 0.4, sy, R * 1.2, rz);
        ctx.fillStyle = '#9b978c';
        ellipse(sx, sy - R * 0.4, R, R * 0.6);
        ctx.fillStyle = '#c4c0b4';
        ellipse(sx - R * 0.25, sy - R * 0.6, R * 0.5, R * 0.3);
        return;
      }
      case 'mile': {
        if (s < 5) return;
        const w = 0.42 * s, h = 0.5 * s, cap = 0.1 * s;
        const x = sx - w / 2, y = sy - h;
        shadow(sx + w * 0.5, sy, w * 0.9, rz);
        const g = ctx.createLinearGradient(0, y, 0, sy);
        g.addColorStop(0, '#e6e0d0');
        g.addColorStop(1, '#b4ab95');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x, sy);
        ctx.lineTo(x, y + cap);
        ctx.quadraticCurveTo(x, y, x + cap, y);
        ctx.lineTo(x + w - cap, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + cap);
        ctx.lineTo(x + w, sy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ctx.fillRect(x + w * 0.1, y + 1, w * 0.8, Math.max(1, s * 0.02));
        const fs = s * 0.2;
        if (fs > 6) {
          const txt = roman(o.idx + 1);
          ctx.font = `600 ${fs.toFixed(1)}px Cinzel, Georgia, serif`;
          const tw = ctx.measureText(txt).width;
          const k = Math.min(1, (w * 0.84) / tw);
          ctx.save();
          ctx.translate(sx, y + h * 0.52);
          ctx.scale(k, 1);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = 'rgba(78,64,40,.8)';
          ctx.fillText(txt, 0, 0);
          ctx.restore();
        }
        return;
      }
    }
  }

  function ambient(iNear, iFar, now) {
    // gentle glints on pure stone, light motes over restored stone
    for (let i = Math.max(0, iNear); i <= iFar; i++) {
      const rz0 = i * SEG_L - camZ;
      if (rz0 > 60) continue;
      const kind = kindOf(i, now);
      if (kind === 'restored' && Math.random() < 0.12) {
        spawn('mote', (Math.random() - 0.5) * ROAD_W, 0.05, i * SEG_L + Math.random() * SEG_L,
          { vy: 0.25 + Math.random() * 0.35, decay: 0.00035, size: 0.03 + Math.random() * 0.03 });
      } else if (kind === 'pure' && Math.random() < 0.05) {
        spawn('glint', (Math.random() - 0.5) * ROAD_W, 0.02, i * SEG_L + Math.random() * SEG_L,
          { vx: 0, vy: 0, vz: 0, decay: 0.0018, size: 0.06 });
      } else if (kind === 'broken' && Math.random() < 0.04) {
        spawn('smoke', (Math.random() - 0.5) * ROAD_W, 0.1, i * SEG_L + Math.random() * SEG_L,
          { vy: 0.35, decay: 0.00045, size: 0.12 });
      }
    }
  }

  function drawParticles() {
    for (const p of parts) {
      const rz = p.z - camZ;
      if (rz <= Z_NEAR || rz > Z_FAR) continue;
      const s = F / rz;
      const x = CX + p.x * s, y = HY + (K - F * p.y) / rz;
      const a = clamp(p.life, 0, 1);
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(40,34,30,${(a * 0.18).toFixed(3)})`;
        circle(x, y, p.size * s);
        continue;
      }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (p.kind === 'ember') ctx.fillStyle = `rgba(255,${(110 + 60 * a) | 0},40,${a.toFixed(3)})`;
      else if (p.kind === 'mote') ctx.fillStyle = `rgba(255,222,150,${(a * 0.9).toFixed(3)})`;
      else if (p.kind === 'dust') ctx.fillStyle = `rgba(255,246,225,${(a * 0.5).toFixed(3)})`;
      else ctx.fillStyle = `rgba(255,255,255,${(Math.sin(a * Math.PI) * 0.95).toFixed(3)})`;
      const r = Math.max(0.7, p.size * s);
      if (p.kind === 'glint') {
        const g = r * 2.2 * Math.sin(a * Math.PI);
        ctx.fillRect(x - g, y - 0.5, g * 2, 1);
        ctx.fillRect(x - 0.5, y - g, 1, g * 2);
      }
      circle(x, y, p.kind === 'glint' ? r * 0.5 : r);
      ctx.restore();
    }
  }

  function drawBeam(now) {
    const a = anims.find((x) => x.type === 'restore');
    if (!a) return;
    const env = Math.sin(clamp(a.p * 1.15, 0, 1) * Math.PI);
    if (env <= 0.01) return;
    const cr = crossEl.getBoundingClientRect(), ar = app.getBoundingClientRect();
    const cx = cr.left - ar.left + cr.width / 2, cy = cr.top - ar.top + cr.height / 2;
    const rz = Math.max(a.idx * SEG_L - camZ + SEG_L * 0.5, Z_NEAR + 1);
    const [bx, by] = proj(0, rz);
    const half = (HALF + 0.6) * F / rz;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, cy, 0, by);
    g.addColorStop(0, `rgba(255,236,190,${(0.55 * env).toFixed(3)})`);
    g.addColorStop(1, `rgba(255,214,140,${(0.28 * env).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy);
    ctx.lineTo(cx + 4, cy);
    ctx.lineTo(bx + half, by);
    ctx.lineTo(bx - half, by);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ---------------- UI ---------------- */

  let uiMode = null;      // 'hours' while choosing
  let menuIdx = -1;
  let phraseT = 0, toastT = 0, tagT = 0;

  function updateUI() {
    const now = Date.now();
    dayLabel.textContent = `DAY ${tIdx + 1}`;
    const kind = kindOf(tIdx, now);
    let mode = 'none';
    if (kind === 'site') mode = uiMode === 'hours' ? 'hours' : 'choose';
    else if (kind === 'building') {
      mode = 'building';
      const d = state.days[todayKey];
      const left = Math.max(0, buildEnd(d) - now);
      $('#progress-bar').style.width = (progressOf(d, now) * 100).toFixed(2) + '%';
      $('#time-left').textContent = fmtLeft(left);
    }
    if (prayerEl.classList.contains('open') || !introDone) mode = 'none';
    controls.dataset.mode = mode;
    crossEl.classList.toggle('calling', brokenTarget() >= 0 && !prayerEl.classList.contains('open'));
    if (!crossEl.classList.contains('calling')) rebuildEl.classList.remove('open');
  }

  function fmtLeft(ms) {
    const s = Math.ceil(ms / 1000);
    if (DEMO) return `${s}s`;
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    if (h > 0) return `${h}h ${pad(m)}m`;
    if (m > 0) return `${m}m`;
    return `${s}s`;
  }

  function positionPhrase() {
    phraseEl.style.top = (HY + D * 0.16) + 'px';
  }
  function showPhrase() {
    const i = tIdx === 0 ? 0 : 1 + ((tIdx - 1) % (PHRASES.length - 1));
    phraseEl.textContent = PHRASES[i];
    phraseEl.classList.add('show');
    clearTimeout(phraseT);
    phraseT = setTimeout(() => phraseEl.classList.remove('show'), 7500);
  }
  function toast(text, ms = 2600) {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
  }
  function showTag(idx, x, y) {
    const d = parseKey(keyAt(idx));
    const date = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }).toUpperCase();
    tagEl.textContent = `DAY ${idx + 1} · ${date}`;
    tagEl.style.left = clamp(x, 90, W - 90) + 'px';
    tagEl.style.top = y + 'px';
    tagEl.classList.add('show');
    clearTimeout(tagT);
    tagT = setTimeout(() => tagEl.classList.remove('show'), 1800);
  }
  function flash(dark) {
    flashEl.classList.remove('go', 'dark');
    void flashEl.offsetWidth;
    if (dark) flashEl.classList.add('dark');
    flashEl.classList.add('go');
  }
  function closeMenus() {
    const was = menuEl.classList.contains('open') || rebuildEl.classList.contains('open') || uiMode === 'hours';
    menuEl.classList.remove('open');
    rebuildEl.classList.remove('open');
    menuIdx = -1;
    if (uiMode === 'hours') { uiMode = null; updateUI(); }
    return was;
  }
  function openMenu(idx, x, y) {
    menuIdx = idx;
    menuEl.style.left = clamp(x, 130, W - 130) + 'px';
    menuEl.style.top = clamp(y, HY + 40, H - 40) + 'px';
    menuEl.classList.add('open');
  }

  /* ---------------- actions ---------------- */

  function startBuild(hours) {
    if (!state.start) state.start = todayKey;
    state.days[todayKey] = { status: 'building', start: Date.now(), hours };
    save(); refresh();
    uiMode = null;
    scrollTarget = 0;
    burst('dust', tIdx, 40, { vy: 0.4, decay: 0.0009, size: 0.05 });
    knownBuilding.add(todayKey);
    showPhrase();
    updateUI();
  }

  function destroy(idx) {
    if (!state.start) state.start = todayKey;
    refresh();
    const key = keyAt(idx);
    const now = Date.now();
    const prevKind = kindOf(idx, now);
    const d = state.days[key];
    const prevP = d && d.status === 'building' ? progressOf(d, now) : 1;
    state.days[key] = Object.assign(d || { start: now, hours: 0 }, { status: 'broken', brokenAt: now });
    save();
    knownBuilding.delete(key);
    anims.push({ type: 'break', idx, t0: now, dur: 1500, p: 0,
      prev: prevKind === 'site' ? 'pure' : prevKind, prevP });
    shakeUntil = performance.now() + 600;
    flash(true);
    burst('ember', idx, 70, { vy: 0.8, decay: 0.0007, size: 0.03 });
    burst('smoke', idx, 26, { vy: 0.4, decay: 0.0004, size: 0.15 });
    if (navigator.vibrate) navigator.vibrate([20, 40, 70]);
    closeMenus();
    phraseEl.classList.remove('show');
    updateUI();
  }

  function restore(idx) {
    const key = keyAt(idx);
    const d = state.days[key];
    if (!d) return;
    d.status = 'restored';
    d.restoredAt = Date.now();
    save();
    anims.push({ type: 'restore', idx, t0: Date.now(), dur: 3600, p: 0 });
    burst('mote', idx, 90, { vy: 0.5, decay: 0.00035, size: 0.04 });
    updateUI();
  }

  /* ---------------- prayer ---------------- */

  let prayer = null;
  const ARC = 2 * Math.PI * 56;
  function openPrayer(idx) {
    if (idx < 0) return;
    prayer = { idx, remaining: PRAYER_MS, last: performance.now(), done: false };
    prayerEl.classList.remove('complete');
    prayerEl.classList.add('open');
    prayerEl.setAttribute('aria-hidden', 'false');
    rebuildEl.classList.remove('open');
    renderTimer();
    updateUI();
  }
  function closePrayer() {
    prayer = null;
    prayerEl.classList.remove('open');
    prayerEl.setAttribute('aria-hidden', 'true');
    updateUI();
  }
  function renderTimer() {
    if (!prayer) return;
    const s = Math.max(0, Math.ceil(prayer.remaining / 1000));
    timerEl.textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`;
    timerArc.style.strokeDasharray = ARC;
    timerArc.style.strokeDashoffset = (ARC * (1 - prayer.remaining / PRAYER_MS)).toFixed(2);
  }
  function stepPrayer(pn) {
    if (!prayer || prayer.done) return;
    if (document.hidden) { prayer.last = pn; return; }
    prayer.remaining -= Math.min(250, pn - prayer.last);
    prayer.last = pn;
    if (prayer.remaining <= 0) {
      prayer.remaining = 0;
      prayer.done = true;
      renderTimer();
      prayerEl.classList.add('complete');
      const idx = prayer.idx;
      scrollTarget = clamp((tIdx - idx) * SEG_L, 0, maxScroll());
      setTimeout(() => {
        closePrayer();
        flash(false);
        setTimeout(() => restore(idx), 500);
      }, 2200);
    } else {
      renderTimer();
    }
  }
  document.addEventListener('visibilitychange', () => { if (prayer) prayer.last = performance.now(); });

  /* ---------------- input ---------------- */

  let drag = null;
  function groundZ(y) { return K / Math.max(y - HY, 24); }
  function localXY(e) {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  canvas.addEventListener('pointerdown', (e) => {
    const [x, y] = localXY(e);
    canvas.setPointerCapture(e.pointerId);
    scrollTarget = null;
    scrollVel = 0;
    drag = { id: e.pointerId, x0: x, y0: y, wz: camZ + groundZ(y), moved: false, lastY: y, lastT: performance.now(), lastS: scroll, vel: 0 };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = localXY(e);
    if (!drag.moved && Math.hypot(x - drag.x0, y - drag.y0) > 8) drag.moved = true;
    if (!drag.moved) return;
    const newCam = drag.wz - groundZ(y);
    scroll = clamp(baseCam() - newCam, 0, maxScroll());
    const tn = performance.now(), dt = tn - drag.lastT;
    if (dt > 0) drag.vel = lerp(drag.vel, (scroll - drag.lastS) / dt, 0.5);
    drag.lastT = tn; drag.lastS = scroll;
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) { scrollVel = performance.now() - d.lastT < 80 ? d.vel : 0; return; }
    onTap(d.x0, d.y0);
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', (e) => { drag = null; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    scrollTarget = null;
    scrollVel = 0;
    scroll = clamp(scroll + e.deltaY * 0.02, 0, maxScroll());
  }, { passive: false });

  function onTap(x, y) {
    if (closeMenus()) return;
    if (y <= HY + 4) return;
    const z = groundZ(y);
    const wx = (x - CX) * z / F;
    const wz = camZ + z;
    if (Math.abs(wx) > HALF + CURB + 0.5) return;
    const idx = Math.floor(wz / SEG_L);
    if (idx < 0 || idx > tIdx) return;
    const kind = kindOf(idx, Date.now());
    if (kind === 'building') { openMenu(idx, x, y); return; }
    if (kind === 'site') {
      buildBtn.classList.remove('nudge'); void buildBtn.offsetWidth; buildBtn.classList.add('nudge');
      return;
    }
    showTag(idx, x, y);
  }

  function holdButton(el, onDone) {
    let timer = 0;
    const start = (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.classList.add('holding');
      clearTimeout(timer);
      timer = setTimeout(() => { el.classList.remove('holding'); onDone(); }, HOLD_MS);
    };
    const cancel = () => { clearTimeout(timer); el.classList.remove('holding'); };
    el.addEventListener('pointerdown', start);
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => el.addEventListener(t, cancel));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  buildBtn.addEventListener('click', () => { uiMode = 'hours'; updateUI(); });
  holdButton($('#btn-destroy'), () => destroy(tIdx));
  document.querySelectorAll('.chip').forEach((c) => c.addEventListener('click', () => startBuild(Number(c.dataset.hours))));

  $('#menu-build').addEventListener('click', () => {
    closeMenus();
    toast(AFFIRM[(Math.random() * AFFIRM.length) | 0]);
    burst('mote', tIdx, 24, { vy: 0.6, decay: 0.0008, size: 0.035 });
  });
  holdButton($('#menu-destroy'), () => { if (menuIdx >= 0) destroy(menuIdx); });

  crossEl.addEventListener('click', () => {
    if (!crossEl.classList.contains('calling')) return;
    menuEl.classList.remove('open');
    rebuildEl.classList.toggle('open');
  });
  $('#btn-rebuild').addEventListener('click', () => openPrayer(brokenTarget()));
  $('#prayer-close').addEventListener('click', closePrayer);
  toTodayEl.addEventListener('click', () => { scrollTarget = 0; scrollVel = 0; });

  /* ---------------- intro ---------------- */

  let introDone = false;
  let introReady = false;
  setTimeout(() => { introReady = true; }, 700);
  function leaveIntro() {
    if (introDone || !introReady) return;
    introDone = true;
    introEl.classList.add('leaving');
    setTimeout(() => introEl.classList.add('gone'), 1700);
    setTimeout(() => {
      updateUI();
      if (kindOf(tIdx, Date.now()) === 'site') showPhrase();
    }, 900);
  }
  introEl.addEventListener('click', leaveIntro);
  setTimeout(leaveIntro, 12000);
  if (qs.has('skipintro')) { introReady = true; leaveIntro(); }

  /* ---------------- clouds ---------------- */

  function makeClouds() {
    const box = $('#clouds');
    box.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('div');
      c.className = 'cloud';
      const w = 70 + Math.random() * 110;
      c.style.setProperty('--w', w + 'px');
      c.style.top = (34 + Math.random() * 44) + '%';
      const dur = 150 + Math.random() * 170;
      c.style.animationDuration = dur + 's';
      c.style.animationDelay = (-Math.random() * dur) + 's';
      c.style.opacity = (0.5 + Math.random() * 0.45).toFixed(2);
      c.style.transformOrigin = 'center';
      const puffs = 4 + ((Math.random() * 3) | 0);
      for (let j = 0; j < puffs; j++) {
        const p = document.createElement('span');
        const pw = w * (0.34 + Math.random() * 0.3);
        p.style.width = p.style.height = pw + 'px';
        p.style.left = (j / (puffs - 1)) * (w - pw) + 'px';
        p.style.bottom = (w * 0.04 + Math.random() * w * 0.1) + 'px';
        c.appendChild(p);
      }
      c.appendChild(document.createElement('i'));
      box.appendChild(c);
    }
  }

  /* ---------------- loop ---------------- */

  const knownBuilding = new Set();
  function normalize() {
    const now = Date.now();
    let changed = false;
    for (const [k, d] of Object.entries(state.days)) {
      if (d.status !== 'building') continue;
      if (now >= buildEnd(d)) {
        d.status = 'built';
        changed = true;
        if (knownBuilding.has(k)) {
          knownBuilding.delete(k);
          const idx = daysBetween(originKey(), k);
          burst('glint', idx, 40, { vx: 0, vy: 0, vz: 0, decay: 0.0012, size: 0.07 });
          burst('mote', idx, 40, { vy: 0.4, decay: 0.0006, size: 0.03 });
        }
      } else knownBuilding.add(k);
    }
    if (changed) save();
  }

  function tick() {
    const prevToday = todayKey;
    refresh();
    if (todayKey !== prevToday) { uiMode = null; scrollTarget = 0; }
    normalize();
    updateUI();
  }

  let lastFrame = performance.now();
  function frame(pn) {
    const dt = Math.min(64, pn - lastFrame);
    lastFrame = pn;
    const now = Date.now();
    stepCamera(dt);
    stepPrayer(pn);
    stepAnims(now);
    stepParticles(dt);
    render(now, pn / 1000);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  resize();
  makeClouds();
  normalize();
  updateUI();
  setInterval(tick, 1000);
  requestAnimationFrame(frame);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {});
})();
