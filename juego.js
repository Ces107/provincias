// The game of the provinces: draw Spain with one finger, or say where each one is. No dependencies.
(() => {
  const $ = (i) => document.getElementById(i), W = window.GEO, KM = 4, MODE = document.body.dataset.juego, HOME = '/provincias/';
  const N = W.names, GROUP = W.group, INK = '#111', SEA = '#0f9fdc', LAND = '#fff', FAR = '#8fd3f0', YES = '#ffe500', NO = '#e5007d', FACE = 'Letra, "Segoe UI", Arial, sans-serif';
  const cv = $('mapa'), cx = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
  const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1]), many = (n, a, b) => n + ' ' + (n === 1 ? a : b);
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('provincias.' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('provincias.' + k, JSON.stringify(v)); } catch (e) { /* private window */ } } };
  const ours = new URLSearchParams(location.search).get('nosotros'); const mine = (v) => { try { if (v !== undefined) { localStorage.setItem('adivina:nosotros', JSON.stringify(v)); } return JSON.parse(localStorage.getItem('adivina:nosotros')); } catch (e) { return 0; } }; if (ours !== null) { mine(ours === '0' ? 0 : 1); }   // our own phones are not counted: the same mark as in Adivina los pueblos
  function tell(ev) { if (location.hostname !== 'cesio.es' || mine()) { return; } try { navigator.sendBeacon('https://gamekit-api.onrender.com/v1/city/web', new Blob([JSON.stringify({ ev, city: 'provincias', block: { dibuja: 0, provincias: 1, comunidades: 2, capitales: 3 }[mode] ?? 0 })], { type: 'text/plain' })); } catch (e) { /* not counted */ } }

  // ---- the map, in km: x to the east, y to the south
  const open = (rows) => rows.map((r) => { const o = [[r[0] / KM, r[1] / KM]]; let x = r[0], y = r[1]; for (let i = 2; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; o.push([x / KM, y / KM]); } return o; });
  const path = (R) => { const p = new Path2D(); for (const r of R) { r.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); } return p; };
  const CAN = new Set(MODE === 'comunidades' ? ['Canarias'] : ['35', '38']), EXTRA = new Set(['51', '52', 'Ceuta', 'Melilla']);
  const P = {}; for (const [k, v] of Object.entries(W.p)) { P[k] = { R: open(v) }; }
  const far = path(open(W.n.rest)), port = open(W.n.PRT), portugal = path(port);
  const ids = Object.keys(P).filter((k) => !EXTRA.has(k)), main = ids.filter((k) => !CAN.has(k) && k !== '07');
  let wide = false, box = [0, 0, 1, 1], V = { s: 1, x: 0, y: 0 }, only = null, canAt = [0, 0], canBox = null, zoom = null, w = 0, h = 0, mode = MODE === 'dibuja' ? 'dibuja' : MODE;
  const NORTH = [672, 48, 185, 133];   // Bizkaia, Gipuzkoa and Álava again, three times as big, on a phone
  const bounds = (R) => { let a = [1e9, 1e9, -1e9, -1e9]; for (const r of R) { for (const q of r) { a = [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[0]), Math.max(a[3], q[1])]; } } return a; };
  const base = new Map([...CAN].map((k) => [k, P[k].R])), cb = bounds([...base.values()].flat());
  function put(x, y) { canAt = [x, y]; for (const k of CAN) { P[k].R = base.get(k).map((r) => r.map((q) => [q[0] - cb[0] + x, q[1] - cb[1] + y])); } for (const p of Object.values(P)) { p.p = path(p.R); const big = p.R.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)); p.c = middle(big, p.R); p.b = bounds(p.R); } }
  const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { s += (r[j][0] * r[i][1] - r[i][0] * r[j][1]); } return s / 2; };
  const inside = (R, x, y) => { let c = false; for (const r of R) { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) { c = !c; } } } return c; };
  function middle(r, R) {   // the widest place on the lines across the middle: a name fits there
    const b = bounds([r]); let best = [0, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    for (let k = 3; k < 8; k++) { const y = b[1] + (b[3] - b[1]) * k / 10, X = []; for (const q of R) { for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i], c = q[j]; if ((a[1] > y) !== (c[1] > y)) { X.push((c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) + a[0]); } } } X.sort((m, n) => m - n); for (let i = 0; i + 1 < X.length; i += 2) { const l = (X[i + 1] - X[i]) * (1 - Math.abs(k - 5) * .06); if (l > best[0]) { best = [l, (X[i] + X[i + 1]) / 2, y]; } } }
    return best.slice(1);
  }
  function lay(pads) {   // pads = [top, right, bottom, left] taken by words
    wide = (w - pads[3] - pads[1]) / (h - pads[0] - pads[2]) > 1.18;
    zoom = !only && !wide && w <= 820 && mode !== 'dibuja' && MODE !== 'comunidades' ? 3 : 0;
    if (only) { let a = [1e9, 1e9, -1e9, -1e9]; for (const k of only) { const b = P[k].b; a = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]; } const m = (a[2] - a[0]) * .06; box = [a[0] - m, a[1] - m, a[2] + m, a[3] + m]; canBox = null; }
    else if (wide) { put(-112, 812); box = [-128, 18, 1382, 1022]; canBox = [-124, 800, 488, 220]; }
    else { const low = zoom ? 1082 : 1010; put(212, low + 12); canBox = [200, low, 488, 220]; box = [196, 18, 1384, low + 226]; }
    const s = Math.min((w - pads[1] - pads[3]) / (box[2] - box[0]), (h - pads[0] - pads[2]) / (box[3] - box[1])); V = { s, x: pads[3] + (w - pads[1] - pads[3] - s * (box[2] - box[0])) / 2 - box[0] * s, y: pads[0] + Math.max(0, (h - pads[0] - pads[2] - s * (box[3] - box[1])) * (wide ? .5 : .35)) - box[1] * s };
  }
  const northAt = () => { const y = canBox[1] + canBox[3] - NORTH[3] * zoom; return [1380 - NORTH[2] * zoom, y]; };
  const toMap = (x, y) => { let q = [(x - V.x) / V.s, (y - V.y) / V.s]; if (zoom) { const [a, b] = northAt(); if (q[0] > a && q[1] > b && q[0] < a + NORTH[2] * zoom && q[1] < b + NORTH[3] * zoom) { q = [(q[0] - a) / zoom + NORTH[0], (q[1] - b) / zoom + NORTH[1]]; q.near = 1; } } return q; };

  // ---- drawing
  function land(c, s, fill, alpha = 1) {   // provinces with a colour each, in map units; s = pixels per km
    c.save(); c.globalAlpha = alpha; c.lineJoin = 'round'; const isles = only && CAN.has(only[0]), K = Object.keys(P).filter((k) => !only || CAN.has(k) === isles); if (!isles) { c.fillStyle = c.strokeStyle = FAR; c.fill(far, 'evenodd'); c.fill(portugal, 'evenodd'); if (only) { c.lineWidth = 8; c.stroke(portugal); } }
    for (const k of K) { c.fillStyle = fill(k) || LAND; c.fill(P[k].p, 'evenodd'); if (only && !only.includes(k)) { c.lineWidth = 1.5 / s; c.stroke(P[k].p); } }
    c.strokeStyle = INK; c.lineWidth = Math.max(.7, Math.min(1.5, s * 1.5)) / s; for (const k of Object.keys(P)) { if (!only || only.includes(k)) { c.stroke(P[k].p); } }
    c.restore();
  }
  function frames(c, s, fill, alpha = 1) { if (only || !canBox) { return; } c.save(); c.globalAlpha = alpha; c.fillStyle = SEA; c.fillRect(...canBox); for (const k of CAN) { c.fillStyle = fill(k) || LAND; c.fill(P[k].p, 'evenodd'); } c.strokeStyle = INK; c.lineWidth = Math.max(.7, Math.min(1.5, s * 1.5)) / s; for (const k of CAN) { c.stroke(P[k].p); } c.lineWidth = 1.2 / s; c.strokeRect(...canBox); if (zoom && c === cx) { const [a, b] = northAt(); c.beginPath(); c.rect(a, b, NORTH[2] * zoom, NORTH[3] * zoom); c.save(); c.clip(); c.fillStyle = SEA; c.fill(); c.translate(a - NORTH[0] * zoom, b - NORTH[1] * zoom); c.scale(zoom, zoom); land(c, s * zoom, fill, 1); c.restore(); c.beginPath(); c.rect(a, b, NORTH[2] * zoom, NORTH[3] * zoom); c.stroke(); } c.restore(); }
  function words(c, view, L, size, edges) {   // the names over the map; one that does not fit beside the others is left to the list
    c.save(); c.font = '700 ' + size + 'px ' + FACE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const done = [];
    for (const k of L) {
      const t = N[k], tw = c.measureText(t).width / 2 + 3, isle = CAN.has(k) && canBox && !only, X = (isle ? canBox[0] + canBox[2] / 2 : P[k].c[0]) * view.s + view.x, Y = isle ? (canBox[1] + (k === '35' ? 0 : canBox[3])) * view.s + view.y + (k === '35' ? -.8 : .85) * size : P[k].c[1] * view.s + view.y; let ok = null;
      for (const [dx, dy] of [[0, 0], [0, -1.1], [0, 1.1], [0, -2.1], [0, 2.1], [1, 0], [-1, 0], [0, 3.1], [0, -3.1]]) { const x = Math.min(edges[0] - tw - 4, Math.max(tw + 4, X + dx * (tw + 8))), y = Y + dy * size, r = [x - tw, y - size * .56, x + tw, y + size * .56]; if (!done.some((q) => q[0] < r[2] && q[2] > r[0] && q[1] < r[3] && q[3] > r[1])) { ok = [x, y, r]; break; } }
      if (!ok) { continue; } done.push(ok[2]); c.lineWidth = size * .34; c.strokeStyle = LAND; c.strokeText(t, ok[0], ok[1]); c.fillStyle = INK; c.fillText(t, ok[0], ok[1]);
    }
    c.restore();
  }
  function line(c, pts, shut, width, colour, dash) { if (!pts.length) { return; } c.save(); c.lineJoin = c.lineCap = 'round'; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); if (shut) { c.closePath(); } if (dash) { c.setLineDash(dash); } c.strokeStyle = colour; c.lineWidth = width; c.stroke(); c.restore(); }

  // ---- one: draw Spain
  let S = [], now = null, res = null, move = null, rival = null;
  const size = (p) => { const b = bounds([p]); return Math.hypot(b[2] - b[0], b[3] - b[1]); }, gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const shut = (p) => p.length > 6 && gap(p[0], p[p.length - 1]) < .2 * size(p);
  const GR = 5, GW = 270, GH = 200;   // squares of 5 km
  const spans = (R, y, wind) => { const X = []; for (const r of R) { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], b = r[i]; if ((a[1] > y) !== (b[1] > y)) { X.push([(b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0], b[1] > a[1] ? 1 : -1]); } } } X.sort((a, b) => a[0] - b[0]); const o = []; let n = 0; X.forEach((q, i) => { const was = n; n = wind ? n + q[1] : (i + 1) % 2; if (!was && n) { o.push([q[0]]); } else if (was && !n) { o[o.length - 1].push(q[0]); } }); return o.filter((q) => q.length === 2); };
  let grid = null; function raster() {
    if (grid) { return grid; } const lab = new Uint8Array(GW * GH), pre = new Float32Array((GW + 1) * GH), keys = ['', ...main, 'PRT']; let all = 0;
    const paint = (R, n) => { for (let y = 0; y < GH; y++) { for (const [a, b] of spans(R, (y + .5) * GR, false)) { for (let x = Math.max(0, Math.ceil(a / GR - .5)); x < Math.min(GW, Math.ceil(b / GR - .5)); x++) { lab[y * GW + x] = n; } } } };
    paint(port, keys.length - 1); main.forEach((k, i) => paint(P[k].R, i + 1));
    const tot = new Float32Array(keys.length); for (let y = 0; y < GH; y++) { for (let x = 0; x < GW; x++) { const n = lab[y * GW + x], v = n && n < keys.length - 1 ? 1 : 0; tot[n]++; all += v; pre[y * (GW + 1) + x + 1] = pre[y * (GW + 1) + x] + v; } }
    let mx = 0, my = 0; for (let y = 0; y < GH; y++) { for (let x = 0; x < GW; x++) { const n = lab[y * GW + x]; if (n && n < keys.length - 1) { mx += x + .5; my += y + .5; } } }
    return (grid = { lab, pre, keys, tot, all: all, mx: mx / all * GR, my: my / all * GR });
  }
  function fit(poly) {   // moves and sizes the drawing, without turning it, until it covers Spain best
    const g = raster(), c = [0, 0]; let A = area(poly) * 3; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const f = poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1]; c[0] += (poly[j][0] + poly[i][0]) * f / 2 / A; c[1] += (poly[j][1] + poly[i][1]) * f / 2 / A; }
    if (!isFinite(c[0])) { const b = bounds([poly]); c[0] = (b[0] + b[2]) / 2; c[1] = (b[1] + b[3]) / 2; }
    const at = (v) => poly.map((q) => [(q[0] - c[0]) * v[0] + g.mx + v[1], (q[1] - c[1]) * v[0] + g.my + v[2]]);
    const score = (v) => { const p = at(v), b = bounds([p]); let D = 0, I = 0; for (let y = Math.floor(b[1] / GR); y <= b[3] / GR; y++) { for (const [a, z] of spans([p], (y + .5) * GR, true)) { D += (z - a) / GR; if (y >= 0 && y < GH) { const l = Math.max(0, Math.min(GW, Math.round(a / GR))), r = Math.max(0, Math.min(GW, Math.round(z / GR))); I += g.pre[y * (GW + 1) + r] - g.pre[y * (GW + 1) + l]; } } } return D ? I / (D + g.all - I) : 0; };
    const k = Math.sqrt(g.all * GR * GR / Math.max(1, Math.abs(area(poly)))); let best = [0, [k, 0, 0]];
    for (const m of [1, .85, 1.18]) { let v = [k * m, 0, 0], b = score(v), st = [.08, 34, 34]; while (st[1] > 1.5) { let hit = false; for (let i = 0; i < 3; i++) { for (const z of [-1, 1]) { const n = [...v]; n[i] += z * st[i] * (i ? 1 : k); if (n[0] <= 0) { continue; } const q = score(n); if (q > b + 1e-6) { b = q; v = n; hit = true; } } } if (!hit) { st = st.map((x) => x / 2); } } if (b > best[0]) { best = [b, v]; } }
    const v = best[1]; return { ok: best[0], k: v[0], tx: g.mx + v[1] - c[0] * v[0], ty: g.my + v[2] - c[1] * v[0] };
  }
  function judge(strokes, placed) {   // strokes in any plane -> which provinces are left out, once placed on the map
    const L = strokes.filter((p) => p.length > 2), big = L.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)); const f = placed ? { k: 1, tx: 0, ty: 0, ok: 0 } : fit(big), M = (p) => p.map((q) => [q[0] * f.k + f.tx, q[1] * f.k + f.ty]), g = raster(), B = M(big), got = new Float32Array(g.keys.length);
    for (let y = 0; y < GH; y++) { for (const [a, b] of spans([B], (y + .5) * GR, true)) { for (let x = Math.max(0, Math.ceil(a / GR - .5)); x < Math.min(GW, Math.ceil(b / GR - .5)); x++) { got[g.lab[y * GW + x]]++; } } }
    const out = main.filter((k, i) => got[i + 1] < g.tot[i + 1] / 2), isles = L.filter((p) => p !== big).map(M); let bal = false, can = false;
    for (const p of isles) { const b = bounds([p]), x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2; if (x > 860 && y < 930) { bal = true; } else if (y > 730 || x < 330) { can = true; } }
    if (!bal) { out.push('07'); } if (!can) { out.push('35', '38'); }
    return { f, big: B, isles, out, port: got[g.keys.length - 1] / g.tot[g.keys.length - 1], ok: f.ok };
  }
  // the drawing in the address, so that who receives it sees it: pairs of letters, one every 2 km
  const D36 = (v) => Math.max(0, Math.min(1295, Math.round((v + 500) / 2))).toString(36).padStart(2, '0'), thin = (p, n) => { let t = 4, o = p; while (o.length > n) { o = rdp(p, t); t *= 1.35; } return o; };
  const rdp = (p, t) => { if (p.length < 3) { return p; } const a = p[0], b = p[p.length - 1], d = gap(a, b) || 1e-9; let m = 0, at = 0; for (let i = 1; i < p.length - 1; i++) { const q = p[i], e = gap(a, b) < 1e-6 ? gap(a, q) : Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / d; if (e > m) { m = e; at = i; } } return m > t ? [...rdp(p.slice(0, at + 1), t).slice(0, -1), ...rdp(p.slice(at), t)] : [a, b]; };
  const pack = (r) => r.out.length + '.' + [thin(r.big, 34), ...r.isles.slice(0, 9).map((p) => thin(p, 5))].map((p) => p.map((q) => D36(q[0]) + D36(q[1])).join('')).join('-');
  const unpack = (m) => { const [n, t] = m.split('.'); if (!/^\d\d?$/.test(n) || +n > 50 || !/^([0-9a-z]{4}){3,60}(-([0-9a-z]{4}){1,12})*$/.test(t)) { return null; } return { n: +n, L: t.split('-').map((s) => s.match(/.{4}/g).map((q) => [parseInt(q.slice(0, 2), 36) * 2 - 500, parseInt(q.slice(2), 36) * 2 - 500])) }; };

  // ---- two: where is it
  let ask = [], at = 0, good = new Set(), bad = [], shown = null, wait = 0, over = false, pool = [];
  const what = (k) => (mode === 'capitales' ? W.cap[k] : W.long && W.long[k] || N[k]);
  const mix = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function quiz(L) { pool = L; ask = mix(L); at = 0; good = new Set(); bad = []; shown = null; over = false; clearTimeout(wait); document.body.classList.remove('done'); say(); tell('play'); }
  const one = { provincias: ['provincia', 'provincias'], capitales: ['capital', 'capitales'], comunidades: ['comunidad', 'comunidades'] };
  function next() { shown = null; at++; if (at >= ask.length) { over = true; document.body.classList.add('done'); tell('win'); } say(); }
  function under(x, y) {   // the province below the finger, or the nearest one at a finger's width
    const q = toMap(x, y), L = only || ids; let k = L.find((i) => inside(P[i].R, q[0], q[1]));
    if (!k) { let d = (q.near ? 9 : 18) / V.s; for (const i of L) { for (const r of P[i].R) { for (const a of r) { const e = gap(a, q); if (e < d) { d = e; k = i; } } } } } return k;
  }
  function pick(x, y) {
    if (over) { return; } if (shown) { clearTimeout(wait); next(); return; }
    const k = under(x, y); if (!k || good.has(k) || bad.includes(k)) { return; }
    const t = ask[at]; if (k === t) { good.add(t); next(); } else { bad.push(t); shown = [t, k]; say(); wait = setTimeout(next, 2600); }
  }

  // ---- the words on the screen
  const html = (i, t) => { const e = $(i); if (e.innerHTML !== t) { e.innerHTML = t; } }, but = (i, t, cls) => `<button type="button" data-do="${i}"${cls ? ` class="${cls}"` : ''}>${t}</button>`;
  const after = `<p class="more"><a href="/adivina-pueblos/">Adivina los pueblos de una provincia</a><br><a data-ev="book" href="https://www.amazon.es/dp/B0HY1WH7JN">Enigmas en el mapa de España (libro)</a></p>`;
  const names = (L) => list(L.map((k) => (mode === 'capitales' ? W.cap[k] : N[k])));
  function say() {
    let t = '', b = '';
    if (mode === 'dibuja') {
      if (!res) { t = rival && !S.length ? `<b>Te mandan un dibujo de España.</b> ${rival.n ? (rival.n === 1 ? 'Le falta ' : 'Le faltan ') + many(rival.n, 'provincia', 'provincias') : 'No le falta ninguna provincia'}. Haz el tuyo${touch ? ' con el dedo' : ''}.` : S.length || now ? '' : `<b>Dibuja España${touch ? ' con el dedo' : ' con el ratón'}</b> y mira qué provincias te dejas fuera.`; if (S.length && !now) { b = `<div class="acts">${but('compare', 'Comparar con el mapa', 'main')}${but('clear', 'Borrar')}</div>`; } } else {
        const n = res.out.length; t = n ? `<strong>${n}</strong><b>${n === 1 ? 'provincia te has dejado fuera' : 'provincias te has dejado fuera'}</b>` : '<strong>50</strong><b>Están las 50 provincias. No te falta ninguna.</b>';
        b = `<p>${n ? names(res.out) + '.' : ''}${res.port > .08 ? ` Y te has llevado el ${Math.round(res.port * 100)} % de Portugal.` : ''}</p>${rival ? `<p class="soft">A quien te mandó el suyo ${rival.n ? (rival.n === 1 ? 'le falta ' : 'le faltan ') + rival.n + ' (línea de puntos)' : 'no le falta ninguna (línea de puntos)'}.</p>` : `<p class="soft">Con un círculo se quedan fuera ${W.circle}.</p>`}<div class="acts">${but('send', 'Enviar mi dibujo', 'main')}${but('again', 'Dibujar otra vez')}${but('quiz', 'Colocar las 50')}</div>${after}`;
      }
    } else if (!over) {
      const k = ask[at]; t = shown ? `<b class="no">Eso es ${N[shown[1]]}.</b> ${mode === 'capitales' ? what(k) + ' es la capital de ' + N[k] : what(k) + ' es esta'}.` : `¿Dónde está <b>${what(k)}</b>?`;
      b = `<p class="soft count"><span>${at + 1} de ${ask.length}</span><span>${bad.length ? many(bad.length, 'fallo', 'fallos') : ''}</span></p>`;
    } else {
      const n = bad.length, w2 = one[mode]; t = n ? `<strong>${n}</strong><b>${n === 1 ? w2[0] + ' te falta por saber' : w2[1] + ' te faltan por saber'}</b>` : `<strong>${ask.length}</strong><b>${ask.length} de ${ask.length}. Las sabes todas.</b>`;
      b = `<p>${n ? list(bad.map((k) => (mode === 'capitales' ? W.cap[k] + (W.cap[k] === N[k] ? '' : ' (' + N[k] + ')') : N[k]))) + '.' : ''}</p><div class="acts">${but('send', 'Enviar mi mapa', 'main')}${n ? but('bad', n === 1 ? 'Repetir la que fallé' : 'Repetir las ' + n + ' que fallé') : ''}${but('whole', 'Jugar otra vez')}</div>${after}`;
    }
    html('dice', t); html('pie', b); document.body.classList.toggle('drawing', mode === 'dibuja' && !res); view();
  }
  // ---- the picture
  const paint = (k) => { if (mode === 'dibuja') { return !res || move && move.t < 1 ? null : EXTRA.has(k) ? LAND : res.out.includes(k) ? NO : YES; } if (EXTRA.has(k)) { return LAND; } if (only && !only.includes(k)) { return FAR; } if (shown) { if (k === shown[0]) { return NO; } } return good.has(k) ? YES : bad.includes(k) ? NO : LAND; };
  function view() {
    const r = cv.getBoundingClientRect(), d = Math.min(3, devicePixelRatio || 1); w = r.width; h = r.height; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const side = w > 820, a = $('dice').getBoundingClientRect(), b = $('pie').getBoundingClientRect();
    lay(side ? [14, 20, 14, Math.min(400, w * .3)] : [Math.max(8, a.bottom - r.top + 6), 6, Math.max(8, r.bottom - b.top + 6), 6]); draw();
  }
  function draw() {
    const d = cv.width / w; cx.setTransform(d, 0, 0, d, 0, 0); cx.fillStyle = SEA; cx.fillRect(0, 0, w, h);
    const on = (c, f) => { c.save(); c.translate(V.x, V.y); c.scale(V.s, V.s); f(); c.restore(); };
    if (mode === 'dibuja' && !res) { const L = now ? [...S, now] : S; for (const p of L) { if (p !== now) { cx.fillStyle = LAND; cx.beginPath(); p.forEach((q, i) => (i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1]))); cx.fill(); } line(cx, p, p !== now && shut(p), 5, INK); } return; }
    const t = move ? move.t : 1; on(cx, () => { land(cx, V.s, paint, t); frames(cx, V.s, paint, t); });
    if (mode === 'dibuja') {
      const go = (q) => { const z = [q[0] * V.s + V.x, q[1] * V.s + V.y]; if (t >= 1) { return z; } const o = [(q[0] - res.f.tx) / res.f.k, (q[1] - res.f.ty) / res.f.k]; return [o[0] + (z[0] - o[0]) * t, o[1] + (z[1] - o[1]) * t]; };
      if (rival && t >= 1) { for (const p of [rival.big, ...rival.isles]) { line(cx, p.map(go), true, 3, INK, [1, 7]); } }
      for (const p of [res.big, ...res.isles]) { line(cx, p.map(go), true, 8, LAND); line(cx, p.map(go), true, 4, INK); }
      if (t >= 1) { words(cx, V, res.out, w > 820 ? 17 : 14, [w, h]); }
    } else {
      const L = over ? bad : shown ? shown : only ? [...good, ...bad] : []; if (shown) { on(cx, () => { cx.strokeStyle = NO; cx.lineWidth = 5 / V.s; cx.stroke(P[shown[0]].p); }); } words(cx, V, L, w > 820 ? 17 : 14, [w, h]);
      if (mode === 'capitales') { for (const k of good) { const c = W.dot[k]; let q = CAN.has(k) ? [c[0] - cb[0] + canAt[0], c[1] - cb[1] + canAt[1]] : c; cx.fillStyle = INK; cx.beginPath(); cx.arc(q[0] * V.s + V.x, q[1] * V.s + V.y, 2.4, 0, 7); cx.fill(); } }
    }
  }
  function compare() {
    const L = S.filter((p) => p.length > 2); if (!L.length) { return; } res = judge(L); store.set('last', res.out.length); tell('win'); move = { t: still ? 1 : 0 }; say(); if (still) { return; }
    const t0 = performance.now(); let end = false; const step = (n) => { const k = Math.min(1, (n - t0) / 1100); move.t = k < 1 ? 1 - Math.pow(1 - k, 3) : 1; draw(); if (k < 1) { requestAnimationFrame(step); } else { end = true; } }; requestAnimationFrame(step); setTimeout(() => { if (!end) { move.t = 1; draw(); } }, 1600);
  }
  // ---- what is sent
  const link = () => 'https://cesio.es' + (mode === 'dibuja' ? HOME + '#d=' + pack(res) : location.pathname + (only && $('grupo') ? '#' + $('grupo').value : ''));
  const words2 = () => {
    if (mode === 'dibuja') { const n = res.out.length; return (n ? `He dibujado España de memoria y me he dejado fuera ${many(n, 'provincia', 'provincias')}: ${names(res.out)}. ¿Y tú?` : 'He dibujado España de memoria y no me he dejado fuera ninguna provincia. ¿Y tú?') + ' ' + link(); }
    const n = bad.length, u = one[mode][1], where = only ? ` de ${$('grupo').selectedOptions[0].dataset.name}` : ''; return (n ? `He puesto en el mapa ${mode === 'comunidades' ? 'las comunidades autónomas' : 'las ' + ask.length + ' ' + u + where} y me ${n === 1 ? 'falta' : 'faltan'} ${n}: ${names(bad)}. ¿Y a ti?` : `He puesto en el mapa las ${ask.length} ${u}${where} sin ningún fallo. ¿Y tú?`) + ' ' + link();
  };
  function picture() {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d'), bad2 = mode === 'dibuja' ? res.out : bad, n = bad2.length, u = one[mode === 'dibuja' ? 'provincias' : mode]; g.fillStyle = SEA; g.fillRect(0, 0, 1080, 1350); g.fillStyle = INK; g.textBaseline = 'alphabetic';
    const top = () => { let head = n ? `Me ${n === 1 ? 'falta' : 'faltan'} ${many(n, ...u)}` : `No me falta ninguna`; let z = 92; if (mode === 'dibuja' && n) { head = `Me he dejado fuera ${many(n, ...u)}`; } do { g.font = `800 ${z}px ${FACE}`; z -= 2; } while (g.measureText(head).width > 980); g.fillText(head, 50, 128);
    g.font = `500 38px ${FACE}`; g.fillText(mode === 'dibuja' ? 'He dibujado España de memoria.' : 'Mapa de España, ' + u[1] + '.', 52, 188); };
    const keep = [V, w, h, zoom, wide, box, canBox, only]; w = 1080; h = 1350; const m0 = mode; if (!only) { mode = 'dibuja'; } lay([224, 24, 200, 24]); mode = m0; zoom = 0; g.save(); g.translate(V.x, V.y); g.scale(V.s, V.s); land(g, V.s / 1.6, paint); frames(g, V.s / 2, paint); g.restore();
    if (mode === 'dibuja') { for (const p of [res.big, ...res.isles]) { const q = p.map((a) => [a[0] * V.s + V.x, a[1] * V.s + V.y]); line(g, q, true, 17, LAND); line(g, q, true, 9, INK); } } words(g, V, bad2, 30, [1080, 1350]);
    [V, w, h, zoom, wide, box, canBox, only] = keep; view(); top();
    g.fillStyle = INK; g.font = `800 50px ${FACE}`; g.fillText(mode === 'dibuja' ? '¿Cuántas te dejas tú?' : '¿Cuántas te faltan a ti?', 52, 1238); g.font = `500 40px ${FACE}`; g.fillText('cesio.es/provincias', 52, 1296); g.font = `500 22px ${FACE}`; g.textAlign = 'right'; g.fillText('Límites: IGN, CC BY 4.0', 1036, 1296);
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  async function send() {
    tell('share'); const text = words2(); let file = null; try { file = new File([await picture()], 'mi-mapa-de-espana.png', { type: 'image/png' }); } catch (e) { /* only words */ }
    try {
      if (navigator.share && touch) { await navigator.share(file && navigator.canShare && navigator.canShare({ files: [file] }) ? { text, files: [file] } : { text }); return; }
      await navigator.clipboard.writeText(text); if (file) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } note('Texto copiado e imagen guardada');
    } catch (e) { if (!e || e.name !== 'AbortError') { note('No se ha podido enviar desde este navegador'); } }
  }
  const note = (t) => { const e = $('aviso'); e.textContent = t; e.hidden = false; clearTimeout(note.t); note.t = setTimeout(() => { e.hidden = true; }, 3200); };

  // ---- hands
  function choose(m) { mode = m; res = null; S = []; now = null; only = null; const g = $('grupo'); if (g) { g.hidden = m === 'dibuja'; g.value = ''; } document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === m)); if (m === 'dibuja') { over = false; clearTimeout(wait); shown = null; say(); } else { quiz(ids); } }
  const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let hand = null;
  cv.addEventListener('pointerdown', (e) => { if (e.button || hand !== null) { return; } if (mode !== 'dibuja') { return; } if (res) { return; } hand = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } const q = xy(e), l = S[S.length - 1];
    if (l && !shut(l)) { const f = size(l) * .16 + 14; if (gap(l[l.length - 1], q) < f) { S.pop(); now = l; } else if (gap(l[0], q) < f) { S.pop(); now = l.reverse(); } } if (!now) { now = [q]; } else { now.push(q); } if (!S.length && now.length === 1) { tell('play'); } $('dice').classList.add('away'); draw(); });
  cv.addEventListener('pointermove', (e) => { if (e.pointerId !== hand || !now) { return; } for (const v of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) { const q = xy(v); if (gap(now[now.length - 1], q) > 2.5) { now.push(q); } } draw(); });
  const up = (e) => { if (e.pointerId !== hand) { return; } hand = null; if (now && now.length > 2 && size(now) > 5) { S.push(now); } now = null; $('dice').classList.remove('away'); say(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('click', (e) => { if (mode !== 'dibuja') { pick(...xy(e)); } });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-ev]'); if (a) { tell(a.dataset.ev); } const m = e.target.closest('[data-mode]'); if (m) { choose(m.dataset.mode); return; } const b = e.target.closest('[data-do]'); if (!b) { return; } const d = b.dataset.do;
    if (d === 'compare') { compare(); } if (d === 'clear' || d === 'again') { S = []; res = null; move = null; say(); } if (d === 'send') { send(); } if (d === 'quiz') { choose('provincias'); } if (d === 'bad') { quiz([...bad]); } if (d === 'whole') { quiz(only || ids); }
  });
  function group(v) { only = v ? ids.filter((k) => W.slug[GROUP[k]] === v) : null; if (only && !only.length) { only = null; } quiz(only || ids); }
  if ($('grupo')) { $('grupo').addEventListener('change', (e) => group(e.target.value)); }
  addEventListener('hashchange', () => { const v = location.hash.slice(1), g = $('grupo'); if (g && [...g.options].some((o) => o.value && o.value === v)) { choose('provincias'); g.value = v; group(v); scrollTo(0, 0); } });
  addEventListener('resize', () => { if (mode === 'dibuja' && !res && S.length) { const d = [w, h]; view(); if (Math.abs(d[0] - w) > 40) { S = []; say(); } } else { view(); } });
  put(-112, 812); const H = location.hash.slice(1);
  if (MODE === 'dibuja') { if (H.startsWith('d=')) { const u = unpack(H.slice(2)); if (u) { rival = { ...judge(u.L, true), n: u.n }; } } if ($('grupo') && H && [...$('grupo').options].some((o) => o.value === H)) { choose('provincias'); $('grupo').value = H; group(H); } else { choose(H === 'colocar' ? 'provincias' : 'dibuja'); } } else { quiz(ids); }
  tell('open'); if (document.fonts) { document.fonts.ready.then(() => view()); }
  window.PROV = { judge, state: () => ({ mode, res, ask, at, good: [...good], bad, over, V, only }), P, unpack, pack, picture, words2, view: () => V, under, zoomAt: (c) => { const [a, b] = northAt(); return [(c[0] - NORTH[0]) * zoom + a, (c[1] - NORTH[1]) * zoom + b]; }, spot: (k) => [P[k].c[0] * V.s + V.x, P[k].c[1] * V.s + V.y] };
})();
