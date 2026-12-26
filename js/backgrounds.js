// Generated backgrounds for the lower half of a split-screen short.
// Every effect is make(seed) -> { step(), draw(ctx) }, drawn in a 1080x960 space.
// step() always advances 1/60 s, so the same seed gives the same video in preview and in export.
const BG = (() => {
  const W = 1080, H = 960, DT = 1 / 60, TAU = Math.PI * 2;

  const rng = seed => {
    let a = seed >>> 0;
    const f = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.r = (lo, hi) => lo + f() * (hi - lo);
    f.pick = list => list[Math.floor(f() * list.length)];
    return f;
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const poly = (c, pts, fill) => {
    c.beginPath();
    pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  };
  const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = fill; c.fill(); };
  const oval = (c, x, y, rx, ry, fill) => { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); c.fillStyle = fill; c.fill(); };
  const box = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); };
  const grad = (c, x0, y0, x1, y1, ...stops) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };
  const layer = (scale = 2 / 3) => {
    const cv = document.createElement('canvas');
    cv.width = W * scale; cv.height = H * scale;
    const c = cv.getContext('2d');
    c.scale(scale, scale);
    return c;
  };

  // ---------- Rug washing ----------
  function rug(seed) {
    const R = rng(seed);
    const palettes = [
      ['#a3172b', '#12284c', '#f1d9a6', '#e08a1e'],
      ['#17406d', '#8e1626', '#f3e2bd', '#d99a2b'],
      ['#0f5a55', '#7a1430', '#f4dfb4', '#e6a13a'],
      ['#7a1f4b', '#1d2f5e', '#f7dcb0', '#ee8a3a']
    ];
    const clean = layer(), dirt = layer();
    let t, drops, last;
    const ROW = 128, ROWS = 8, SWEEP = 1.25, DONE = ROWS * SWEEP;

    const star = (c, x, y, r, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * TAU) / 16 - Math.PI / 2, q = i % 2 ? r * 0.74 : r;
        c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
      }
      c.fill();
    };
    const diamond = (c, x, y, rx, ry, fill) => poly(c, [[x, y - ry], [x + rx, y], [x, y + ry], [x - rx, y]], fill);

    function weave() {
      const c = clean, [field, border, cream, gold] = R.pick(palettes);
      c.fillStyle = '#5d6670'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#eadfc8'; c.lineWidth = 5;
      for (let y = 40; y < H - 36; y += 13) { c.beginPath(); c.moveTo(18, y); c.lineTo(W - 18, y); c.stroke(); }
      const rect = (m, fill) => { c.fillStyle = fill; c.fillRect(50 + m, 30 + m, W - 100 - 2 * m, H - 60 - 2 * m); };
      rect(0, border); rect(14, cream); rect(22, border); rect(98, cream); rect(106, gold); rect(118, field);
      const motif = (x, y, i) => {
        diamond(c, x, y, 34, 34, i % 2 ? gold : cream);
        diamond(c, x, y, 21, 21, field);
        diamond(c, x, y, 9, 9, cream);
      };
      const nx = 12, ny = 10;
      for (let i = 0; i <= nx; i++) { const x = 110 + ((W - 220) * i) / nx; motif(x, 90, i); motif(x, H - 90, i); }
      for (let i = 1; i < ny; i++) { const y = 90 + ((H - 180) * i) / ny; motif(110, y, i); motif(W - 110, y, i); }
      for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) diamond(c, 225 + i * 105, 210 + j * 135, 15, 24, (i + j) % 2 ? gold : cream);
      for (const [x, r] of [[290, 135], [790, 135], [540, 205]]) {
        for (let k = 0; k < 8; k++) {
          const a = (k * TAU) / 8;
          diamond(c, x + Math.cos(a) * r * 1.08, 480 + Math.sin(a) * r * 1.08, r * 0.17, r * 0.17, gold);
        }
        star(c, x, 480, r, cream); star(c, x, 480, r * 0.9, border); star(c, x, 480, r * 0.66, gold);
        star(c, x, 480, r * 0.56, field); star(c, x, 480, r * 0.32, cream); star(c, x, 480, r * 0.2, border);
      }
      c.fillStyle = 'rgba(0,0,0,.09)';
      for (let y = 30; y < H - 30; y += 6) c.fillRect(50, y, W - 100, 2);
    }
    function soil() {
      const c = dirt;
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, W, H);
      c.fillStyle = 'rgba(66,52,38,.93)'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 1500; i++) {
        const v = R();
        oval(c, R() * W, R() * H, R.r(3, 46), R.r(3, 24), v < 0.5 ? 'rgba(35,26,18,.16)' : v < 0.85 ? 'rgba(112,90,62,.15)' : 'rgba(150,128,92,.13)');
      }
    }
    const head = time => {
      const row = Math.min(ROWS - 1, Math.floor(time / SWEEP)), k = time / SWEEP - row;
      const p = ease(clamp(k, 0, 1));
      return [(row % 2 ? 1 - p : p) * (W + 200) - 100, row * ROW + 32 + Math.sin(time * 9) * 5, row % 2 ? -1 : 1];
    };
    function reset() { t = 0; drops = []; last = null; weave(); soil(); }
    reset();

    return {
      step() {
        t += DT;
        if (t < DONE) {
          const [x, y, dir] = head(t);
          dirt.globalCompositeOperation = 'destination-out';
          const from = last && last[2] === dir ? last[0] : x, n = Math.ceil(Math.abs(x - from) / 9) + 1;
          for (let i = 0; i < n; i++) {
            const q = from + ((x - from) * i) / n;
            dirt.fillStyle = '#000';
            dirt.beginPath();
            dirt.roundRect(q - 20, y - 70 + R.r(-7, 7), 40, 140 + R.r(-7, 7), 18);
            dirt.fill();
          }
          last = [x, y, dir];
          for (let i = 0; i < 9; i++) {
            const mud = R() < 0.55;
            drops.push({ x: x + dir * 18, y: y + R.r(-66, 66), vx: dir * R.r(120, 620), vy: R.r(-230, 230), r: R.r(3, mud ? 11 : 16), life: R.r(0.2, 0.6), c: mud ? '#6b543a' : R.pick(['#ffffff', '#dff4ff', '#b9e6fb']) });
          }
        }
        for (const d of drops) { d.x += d.vx * DT; d.y += d.vy * DT; d.vx *= 0.95; d.life -= DT; }
        drops = drops.filter(d => d.life > 0);
        if (t > DONE + 1.8) reset();
      },
      draw(c) {
        c.drawImage(clean.canvas, 0, 0, W, H);
        c.drawImage(dirt.canvas, 0, 0, W, H);
        for (const d of drops) { c.globalAlpha = clamp(d.life * 3, 0, 0.9); disc(c, d.x, d.y, d.r, d.c); }
        c.globalAlpha = 1;
        if (t < DONE) {
          const [x, y, dir] = head(t);
          poly(c, [[x - dir * 70, y - 16], [x - dir * 70, y + 16], [x + dir * 16, y + 70], [x + dir * 16, y - 70]], 'rgba(225,246,255,.62)');
          c.lineCap = 'round';
          c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 34;
          c.beginPath(); c.moveTo(x - dir * 84, y + 26); c.lineTo(x - dir * 330, y + 640); c.stroke();
          c.strokeStyle = '#2b3036'; c.lineWidth = 30;
          c.beginPath(); c.moveTo(x - dir * 84, y); c.lineTo(x - dir * 350, y + 600); c.stroke();
          c.strokeStyle = '#6d7780'; c.lineWidth = 7;
          c.beginPath(); c.moveTo(x - dir * 90, y - 2); c.lineTo(x - dir * 356, y + 598); c.stroke();
          box(c, x - dir * 78 - 24, y - 27, 48, 54, 10, '#ffc21a');
        } else {
          const q = ((t - DONE) / 1.1) * (W + 700) - 350;
          poly(c, [[q, 0], [q + 150, 0], [q - 150, H], [q - 300, H]], 'rgba(255,255,255,.3)');
        }
      }
    };
  }

  // ---------- Soap cutting ----------
  function soap(seed) {
    const R = rng(seed);
    const N = 9, L = 6, A = 47, B = 25, Z = 46, BASE = 385, CUT = 1.5, IN = 0.7;
    const sets = [
      { bg: ['#ffd7e4', '#ff9dbb'], h: [335, 190], s: 78 },
      { bg: ['#c9f1ff', '#7cc8ee'], h: [205, 45], s: 80 },
      { bg: ['#e8dcff', '#b69bf0'], h: [262, 330], s: 70 },
      { bg: ['#fff0bf', '#ffc65c'], h: [18, 50], s: 88 },
      { bg: ['#d3f7e6', '#7fdcb8'], h: [160, 300], s: 62 }
    ];
    let set = R.pick(sets), t = 0, fly = [], done = -1;
    const iso = (x, y, z, ox = 0) => [540 + (x - y) * A + ox, BASE + (x + y) * B - z * Z];
    const tone = (z, l) => { const k = z / (L - 1); return `hsl(${set.h[0] + (set.h[1] - set.h[0]) * k} ${set.s}% ${l}%)`; };
    const G = 0.05;
    const top = (c, x, y, z, ox) => {
      poly(c, [iso(x + G, y + G, z + 1, ox), iso(x + 1 - G, y + G, z + 1, ox), iso(x + 1 - G, y + 1 - G, z + 1, ox), iso(x + G, y + 1 - G, z + 1, ox)], tone(z, 78));
    };
    return {
      step() {
        t += DT;
        const q = t - IN, l = Math.floor(q / CUT);
        if (q > 0 && l < L) {
          const front = ((q % CUT) / (CUT * 0.86)) * N, z = L - 1 - l;
          for (let col = 0; col < N; col++) {
            const id = l * N + col;
            if (id > done && front >= col + 0.4) {
              done = id;
              for (let y = 0; y < N; y++) {
                const [sx, sy] = iso(col + 0.5, y + 0.5, z + 0.7);
                fly.push({ x: sx, y: sy, vx: R.r(110, 330), vy: R.r(-430, -150), a: 0, va: R.r(-7, 7), z, d: R.r(0, 0.07), s: R.r(0.88, 1) });
              }
            }
          }
        }
        for (const f of fly) {
          if ((f.d -= DT) > 0) continue;
          f.x += f.vx * DT; f.y += f.vy * DT; f.vy += 1500 * DT; f.a += f.va * DT;
        }
        fly = fly.filter(f => f.y < H + 90);
        if (t > IN + L * CUT + 0.7) { t = 0; done = -1; const old = set; while (set === old) set = R.pick(sets); }
      },
      draw(c) {
        c.fillStyle = grad(c, 0, 0, 0, H, ...set.bg); c.fillRect(0, 0, W, H);
        const ox = -(1 - ease(t / IN)) * 1150, q = Math.max(0, t - IN), l = Math.min(L, Math.floor(q / CUT));
        const board = (z, f) => poly(c, [iso(-0.8, -0.8, z), iso(N + 0.8, -0.8, z), iso(N + 0.8, N + 0.8, z), iso(-0.8, N + 0.8, z)], f);
        board(-1.1, 'rgba(70,30,60,.22)'); board(-0.45, '#c9824a'); board(-0.12, '#eeb27a');
        const cutCols = l < L ? clamp(done - l * N + 1, 0, N) : N, zt = L - 1 - l;
        poly(c, [iso(0.3, 0.3, 0, ox), iso(N + 0.7, 0.3, 0, ox), iso(N + 0.7, N + 0.5, 0, ox), iso(0.3, N + 0.5, 0, ox)], 'rgba(90,40,20,.25)');
        const sides = (z, from) => {
          for (let i = 0; i < N; i++) {
            if (i >= from) poly(c, [iso(i + G, N, z + G, ox), iso(i + 1 - G, N, z + G, ox), iso(i + 1 - G, N, z + 1 - G, ox), iso(i + G, N, z + 1 - G, ox)], tone(z, 64));
            if (from < N) poly(c, [iso(N, i + G, z + G, ox), iso(N, i + 1 - G, z + G, ox), iso(N, i + 1 - G, z + 1 - G, ox), iso(N, i + G, z + 1 - G, ox)], tone(z, 52));
          }
        };
        const core = (h, from) => {
          if (h <= 0) return;
          const z = Math.max(0, h - 1);
          poly(c, [iso(from, 0, h, ox), iso(N, 0, h, ox), iso(N, 0, 0, ox), iso(N, N, 0, ox), iso(from, N, 0, ox), iso(from, N, h, ox)], tone(z, 42));
        };
        if (zt > 0) {
          core(zt, 0);
          for (let z = 0; z < zt; z++) sides(z, 0);
          for (let x = 0; x < cutCols; x++) for (let y = 0; y < N; y++) top(c, x, y, zt - 1, ox);
        }
        const active = t > IN && l < L, k = active ? (q % CUT) / (CUT * 0.86) : 0;
        if (active && k <= 1.02) {
          const bx = k * N, lo = zt + 0.02, hi = zt + 3;
          const p = [iso(bx, -0.9, lo), iso(bx, N + 0.9, lo), iso(bx - 0.4, N + 0.9, hi), iso(bx - 0.4, -0.9, hi)];
          poly(c, p, grad(c, p[1][0], p[1][1], p[0][0], p[0][1], '#8f9aa8', '#f7fbff', '#aab5c2', '#e6edf4'));
          const e = [iso(bx, -0.9, lo + 0.35), iso(bx, N + 0.9, lo + 0.35)];
          poly(c, [p[0], p[1], e[1], e[0]], '#ffffff');
          const g0 = iso(bx - 0.4, -0.9, hi), g1 = iso(bx - 0.4, N + 0.9, hi);
          c.strokeStyle = '#4a2c2a'; c.lineWidth = 34; c.lineCap = 'round';
          c.beginPath(); c.moveTo(...g0); c.lineTo(...g1); c.stroke();
          c.strokeStyle = '#7b4a41'; c.lineWidth = 9;
          c.beginPath(); c.moveTo(g0[0], g0[1] - 7); c.lineTo(g1[0], g1[1] - 7); c.stroke();
        }
        if (zt >= 0 && cutCols < N) {
          poly(c, [iso(cutCols, 0, zt + 1, ox), iso(N, 0, zt + 1, ox), iso(N, N, zt + 1, ox), iso(N, N, zt, ox), iso(cutCols, N, zt, ox), iso(cutCols, N, zt + 1, ox)], tone(zt, 42));
          poly(c, [iso(N, 0, zt + 1, ox), iso(N, 0, zt, ox), iso(N, N, zt, ox), iso(N, N, zt + 1, ox)], tone(zt, 42));
          sides(zt, cutCols);
          for (let x = cutCols; x < N; x++) for (let y = 0; y < N; y++) top(c, x, y, zt, ox);
        }
        for (const f of fly) {
          c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.scale(f.s, f.s);
          poly(c, [[0, -B], [A, 0], [0, B], [-A, 0]], tone(f.z, 80));
          poly(c, [[-A, 0], [0, B], [0, B + Z], [-A, Z]], tone(f.z, 65));
          poly(c, [[A, 0], [0, B], [0, B + Z], [A, Z]], tone(f.z, 53));
          c.restore();
        }
      }
    };
  }

  // ---------- Coloured sand ----------
  function sand(seed) {
    const R = rng(seed), GW = 180, GH = 160;
    const cells = new Uint8Array(GW * GH);
    const cv = document.createElement('canvas');
    cv.width = GW; cv.height = GH;
    const sc = cv.getContext('2d'), img = sc.createImageData(GW, GH), px = new Uint32Array(img.data.buffer);
    const palette = R.pick([
      ['#ff4d6d', '#ff8f3f', '#ffd23f', '#3dd6c4', '#3b8bff', '#8b5cf6'],
      ['#f72585', '#b5179e', '#7209b7', '#4361ee', '#4cc9f0', '#ffe5a0'],
      ['#e63946', '#f4a261', '#e9c46a', '#2a9d8f', '#a8dadc', '#f1faee']
    ]);
    const lut = new Uint32Array(256);
    lut[0] = 0xff2a1420; lut[1] = 0xffb9c9e6;
    palette.forEach((hex, i) => {
      const v = parseInt(hex.slice(1), 16);
      for (let k = 0; k < 4; k++) {
        const m = 0.8 + k * 0.066;
        lut[2 + i * 4 + k] = (0xff << 24) | (((v & 255) * m) << 16) | ((((v >> 8) & 255) * m) << 8) | ((v >> 16) * m);
      }
    });
    const count0 = 1 + Math.floor(R() * 3), speed = R.r(1, 1.7), span = 74 / count0;
    let t = 0, drain = false, colour = 0, dirn = 1;
    const nozzle = k => (GW * (k + 0.5)) / count0 + Math.sin(t * speed + k * 2.1) * span;
    return {
      step() {
        t += DT;
        colour = Math.floor(t / 1.1) % palette.length;
        for (let rep = 0; rep < 2; rep++) {
          if (!drain) for (let k = 0; k < count0; k++) for (let i = 0; i < 34 / count0; i++) {
            const at = 9 * GW + clamp(Math.round(nozzle(k) + R.r(-9, 9)), 0, GW - 1);
            if (!cells[at]) cells[at] = 2 + ((colour + k * 2) % palette.length) * 4 + Math.floor(R() * 4);
          }
          if (drain) for (let x = 0; x < GW; x++) cells[(GH - 1) * GW + x] = 0;
          dirn = -dirn;
          for (let y = GH - 2; y >= 0; y--) for (let i = 0; i < GW; i++) {
            const x = dirn > 0 ? i : GW - 1 - i, at = y * GW + x, v = cells[at];
            if (v < 2) continue;
            const b = at + GW;
            if (!cells[b]) { cells[b] = v; cells[at] = 0; continue; }
            const s = R() < 0.5 ? 1 : -1;
            for (const d of [s, -s]) if (x + d >= 0 && x + d < GW && !cells[b + d] && !cells[at + d]) { cells[b + d] = v; cells[at] = 0; break; }
          }
        }
        let high = 0, count = 0;
        for (let x = 0; x < GW; x++) if (cells[26 * GW + x] > 1 && cells[32 * GW + x] > 1 && cells[38 * GW + x] > 1) high++;
        for (let i = 0; i < cells.length; i += 7) if (cells[i] > 1) count++;
        if (!drain && high > 34) drain = true;
        if (drain && count < 40) drain = false;
      },
      draw(c) {
        for (let i = 0; i < cells.length; i++) px[i] = lut[cells[i]];
        sc.putImageData(img, 0, 0);
        c.imageSmoothingEnabled = false;
        c.drawImage(cv, 0, 0, W, H);
        c.imageSmoothingEnabled = true;
        for (let k = 0; k < count0; k++) {
          const x = nozzle(k) * 6;
          poly(c, [[x - 92, 0], [x + 92, 0], [x + 52, 56], [x - 52, 56]], grad(c, x - 92, 0, x + 92, 0, '#c98f3a', '#ffe3a1', '#b87a28'));
          box(c, x - 58, 48, 116, 16, 6, '#8d5a1c');
        }
      }
    };
  }

  // ---------- Ball and rings ----------
  function rings(seed) {
    const R = rng(seed), CX = 540, CY = 480, RB = 19;
    let list, balls, bits, t, wait, stuck;
    const base = R() * 360;
    const ball = (x, y) => { const a = R() * TAU, v = R.r(420, 680); return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, h: R() * 360, tr: [] }; };
    const reset = () => {
      list = Array.from({ length: 9 }, (_, i) => ({ r: 128 + i * 40, a: R() * TAU, w: (i % 2 ? -1 : 1) * R.r(0.7, 1.5), g: 0.62 - i * 0.032, h: base + i * 26, hit: 0 }));
      balls = [ball(CX, CY)]; bits = []; t = 0; wait = 0; stuck = 0;
    };
    reset();
    return {
      step() {
        t += DT; stuck += DT;
        for (const q of list) { q.a = (q.a + q.w * DT) % TAU; q.hit *= 0.9; }
        const ring = list[0];
        let broke = null;
        for (const b of balls) {
          b.tr.push(b.x, b.y); if (b.tr.length > 28) b.tr.splice(0, 2);
          b.vy += 760 * DT; b.x += b.vx * DT; b.y += b.vy * DT;
          if (!ring || broke) continue;
          const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy);
          if (d + RB + 7 < ring.r) continue;
          let off = Math.atan2(dy, dx) - ring.a; off = Math.atan2(Math.sin(off), Math.cos(off));
          if (Math.abs(off) < ring.g / 2 + Math.max(0, stuck - 4) * 0.12) { broke = b; continue; }
          const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          if (vn > 0) {
            b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny;
            const a = R.r(-0.22, 0.22), v = clamp(Math.hypot(b.vx, b.vy) * 1.01, 480, 960), th = Math.atan2(b.vy, b.vx) + a;
            b.vx = Math.cos(th) * v; b.vy = Math.sin(th) * v; b.h += 24; ring.hit = 1;
          }
          b.x = CX + nx * (ring.r - RB - 7); b.y = CY + ny * (ring.r - RB - 7);
        }
        if (broke) {
          list.shift(); stuck = 0;
          for (let i = 0; i < 90; i++) { const a = R() * TAU, v = R.r(60, 420); bits.push({ x: CX + Math.cos(a) * ring.r, y: CY + Math.sin(a) * ring.r, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, l: R.r(0.5, 1.1), h: ring.h }); }
          for (let i = 0; i < 3; i++) balls.push(ball(broke.x * 0.9 + CX * 0.1, broke.y * 0.9 + CY * 0.1));
        }
        for (const p of bits) { p.x += p.vx * DT; p.y += p.vy * DT; p.vy += 700 * DT; p.l -= DT; }
        bits = bits.filter(p => p.l > 0);
        if (!list.length && (wait += DT) > 1.8) reset();
      },
      draw(c) {
        c.fillStyle = '#120a24'; c.fillRect(0, 0, W, H);
        c.lineCap = 'round';
        for (const q of list) {
          c.strokeStyle = `hsl(${q.h} 95% ${62 + q.hit * 28}%)`; c.lineWidth = 11 + q.hit * 8;
          c.beginPath(); c.arc(CX, CY, q.r, q.a + q.g / 2, q.a + TAU - q.g / 2); c.stroke();
        }
        for (const p of bits) { c.globalAlpha = clamp(p.l * 2, 0, 1); disc(c, p.x, p.y, 7, `hsl(${p.h} 95% 66%)`); }
        for (const b of balls) {
          for (let i = 0; i < b.tr.length; i += 2) { c.globalAlpha = (i / b.tr.length) * 0.4; disc(c, b.tr[i], b.tr[i + 1], RB * (0.3 + (0.65 * i) / b.tr.length), `hsl(${b.h} 100% 62%)`); }
          c.globalAlpha = 1;
          disc(c, b.x, b.y, RB, `hsl(${b.h} 100% 68%)`); disc(c, b.x - 6, b.y - 6, 6, 'rgba(255,255,255,.8)');
        }
        c.globalAlpha = 1;
      }
    };
  }

  // ---------- Shared helpers for the ball effects ----------
  const spray = (R, bits, x, y, n, hue, v = 320) => {
    for (let i = 0; i < n; i++) { const a = R() * TAU, s = R.r(0.2, 1) * v; bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: R.r(0.25, 0.7), h: hue, r: R.r(3, 8) }); }
  };
  const moveBits = bits => { for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.x += p.vx * DT; p.y += p.vy * DT; p.vy += 600 * DT; if ((p.l -= DT) <= 0) bits.splice(i, 1); } };
  const drawBits = (c, bits) => { for (const p of bits) { c.globalAlpha = clamp(p.l * 3, 0, 1); disc(c, p.x, p.y, p.r, `hsl(${p.h} 95% 66%)`); } c.globalAlpha = 1; };
  const shiny = (c, x, y, r, h) => { disc(c, x, y, r, `hsl(${h} 95% 64%)`); disc(c, x - r * 0.3, y - r * 0.32, r * 0.28, 'rgba(255,255,255,.75)'); };
  const trail = (c, b, r) => {
    for (let i = 0; i < b.tr.length; i += 2) { const k = i / b.tr.length; c.globalAlpha = k * 0.4; disc(c, b.tr[i], b.tr[i + 1], r * (0.3 + 0.65 * k), `hsl(${b.h} 100% 62%)`); }
    c.globalAlpha = 1;
  };
  const remember = (b, n = 24) => { b.tr.push(b.x, b.y); if (b.tr.length > n) b.tr.splice(0, 2); };
  const setSpeed = (b, v) => { const s = Math.hypot(b.vx, b.vy) || 1; b.vx *= v / s; b.vy *= v / s; };
  const turn = (b, a) => { const c = Math.cos(a), s = Math.sin(a), vx = b.vx; b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c; };

  // ---------- Balls looking for the exit ----------
  // A ball that touches the wall dies there. Later balls bounce off every dead one, until one gets out.
  function freeze(seed) {
    const R = rng(seed), CX = 540, r = 22, GAP = 50;
    let sides = R.pick([0, 0, 6, 4, 3, 8]), CY, apo, exit, dead, b, bits = [], shots, end, base, hit, t = 0;
    const normal = i => { const a = Math.PI / 2 + (i * TAU) / sides; return [Math.cos(a), Math.sin(a)]; };
    // [distance to the wall, normal x, normal y, is this the side with the exit]
    const near = (x, y) => {
      const dx = x - CX, dy = y - CY;
      if (!sides) { const d = Math.hypot(dx, dy) || 1; return [apo - d, dx / d, dy / d, true]; }
      let best = [1e9, 0, 0, false];
      for (let i = 0; i < sides; i++) { const [nx, ny] = normal(i), d = apo - dx * nx - dy * ny; if (d < best[0]) best = [d, nx, ny, i === exit.side]; }
      return best;
    };
    const shoot = () => {
      // The first balls never aim straight at the exit, so every round builds up a little.
      let a = R() * TAU;
      while (shots < 12 && Math.cos(a) * exit.nx + Math.sin(a) * exit.ny > 0.9) a = R() * TAU;
      const v = 900 + Math.min(350, shots * 6);
      b = { x: CX, y: CY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, v, h: (base + shots * 7) % 360, tr: [] };
      shots++;
    };
    const reset = () => {
      CY = sides === 3 ? 590 : 480; apo = sides === 3 ? 235 : sides === 4 ? 360 : 390;
      const side = sides ? Math.floor(R() * sides) : 0, [nx, ny] = sides ? normal(side) : (a => [Math.cos(a), Math.sin(a)])(R() * TAU);
      exit = { side, nx, ny, x: CX + nx * apo, y: CY + ny * apo };
      dead = []; shots = 0; end = 0; hit = 0; base = R() * 360; shoot();
    };
    reset();
    const bounce = () => {
      for (let pass = 0; pass < 2; pass++) for (const d of dead) {
        const dx = b.x - d.x, dy = b.y - d.y, q = Math.hypot(dx, dy);
        if (q >= 2 * r) continue;
        const nx = q ? dx / q : 1, ny = q ? dy / q : 0, vn = b.vx * nx + b.vy * ny;
        b.x = d.x + nx * 2 * r; b.y = d.y + ny * 2 * r; d.glow = 1;
        if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; turn(b, R.r(-0.09, 0.09)); setSpeed(b, b.v); }
      }
    };
    return {
      step() {
        t += DT; moveBits(bits); hit *= 0.9;
        for (const d of dead) d.glow *= 0.92;
        if (end) {
          end += DT; b.x += b.vx * DT; b.y += b.vy * DT; remember(b, 40);
          if (end > 0.45) for (const d of dead) { d.vy += 1500 * DT; d.x += d.vx * DT; d.y += d.vy * DT; }
          if (end > 2) { const old = sides; while (sides === old) sides = R.pick([0, 6, 4, 3, 8]); reset(); }
          return;
        }
        for (let k = 0; k < 3; k++) {
          b.x += (b.vx * DT) / 3; b.y += (b.vy * DT) / 3;
          bounce();
          const [d, nx, ny, own] = near(b.x, b.y);
          if (d > r) continue;
          const ox = b.x - exit.x, oy = b.y - exit.y, along = -ox * exit.ny + oy * exit.nx;
          if (own && ox * exit.nx + oy * exit.ny > -2 * r && Math.abs(along) < GAP - 4) {
            // Inside the doorway: keep clear of its posts and let the ball through.
            const lim = GAP - r;
            if (Math.abs(along) > lim) {
              const s = Math.sign(along), tx = -exit.ny * s, ty = exit.nx * s, vt = b.vx * tx + b.vy * ty, over = Math.abs(along) - lim;
              b.x -= tx * over; b.y -= ty * over;
              if (vt > 0) { b.vx -= 2 * vt * tx; b.vy -= 2 * vt * ty; }
            }
            if (d < -r) {
              end = DT;
              for (let i = 0; i < 5; i++) spray(R, bits, exit.x, exit.y, 18, base + i * 60, 760);
              for (const q of dead) { q.vx = (q.x - CX) * R.r(0.4, 2); q.vy = R.r(-700, 0); q.glow = 1; }
              break;
            }
            continue;
          }
          b.x -= nx * (r - d); b.y -= ny * (r - d);
          dead.push({ x: b.x, y: b.y, h: b.h, glow: 1, vx: 0, vy: 0 });
          hit = 1; spray(R, bits, b.x, b.y, 8, b.h); shoot();
          break;
        }
        remember(b, 22);
      },
      draw(c) {
        c.fillStyle = '#0d1030'; c.fillRect(0, 0, W, H);
        const q = apo + 6;
        c.strokeStyle = `hsl(${base} 80% ${72 + hit * 25}%)`; c.lineWidth = 12 + hit * 6; c.lineJoin = 'round'; c.lineCap = 'butt';
        c.beginPath();
        if (!sides) c.arc(CX, CY, q, 0, TAU);
        else { const k = q / Math.cos(Math.PI / sides); for (let i = 0; i < sides; i++) { const a = Math.PI / 2 + ((i + 0.5) * TAU) / sides; c.lineTo(CX + Math.cos(a) * k, CY + Math.sin(a) * k); } c.closePath(); }
        c.stroke();
        c.save(); c.translate(exit.x, exit.y); c.rotate(Math.atan2(exit.ny, exit.nx));
        c.fillStyle = '#0d1030'; c.fillRect(-16, -GAP, 44, 2 * GAP);
        for (const s of [-1, 1]) box(c, -10, s * (GAP + 7) - 8, 34, 16, 8, '#3dff9a');
        for (let i = 0; i < 2; i++) {
          const p = (t * 1.3 + i * 0.5) % 1, x = 14 + p * 44;
          c.globalAlpha = Math.sin(p * Math.PI); c.strokeStyle = '#3dff9a'; c.lineWidth = 9; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x, -22); c.lineTo(x + 20, 0); c.lineTo(x, 22); c.stroke();
        }
        c.restore(); c.globalAlpha = 1;
        for (const d of dead) { disc(c, d.x, d.y, r, `hsl(${d.h} 80% ${54 + d.glow * 34}%)`); disc(c, d.x, d.y, r * 0.55, `hsl(${d.h} 85% ${42 + d.glow * 40}%)`); }
        trail(c, b, r); shiny(c, b.x, b.y, r, b.h);
        drawBits(c, bits);
      }
    };
  }

  // Moves a ball through a tile grid one axis at a time; hit(col,row) returns true for a solid tile.
  const throughGrid = (b, r, size, hit) => {
    for (const ax of ['x', 'y']) {
      const v = ax === 'x' ? 'vx' : 'vy', was = b[ax];
      b[ax] += b[v] * DT;
      const x0 = Math.floor((b.x - r) / size), x1 = Math.floor((b.x + r) / size), y0 = Math.floor((b.y - r) / size), y1 = Math.floor((b.y + r) / size);
      let solid = false;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (hit(x, y)) solid = true;
      if (solid) { b[ax] = was; b[v] = -b[v]; }
    }
    const edge = (ax, v, max) => { if (b[ax] < r) { b[ax] = r; b[v] = Math.abs(b[v]); } if (b[ax] > max - r) { b[ax] = max - r; b[v] = -Math.abs(b[v]); } };
    edge('x', 'vx', W); edge('y', 'vy', H);
  };

  // ---------- Ball eating its way out of a picture ----------
  function eater(seed) {
    const R = rng(seed), S = 20, GW = W / S, GH = H / S, r = 14;
    const pics = {
      heart: (x, y) => { y = -y * 1.12 + 0.12; x *= 1.12; return (x * x + y * y - 0.62) ** 3 - x * x * y ** 3 * 1.6 < 0 ? 350 : -1; },
      star: (x, y) => { const a = Math.atan2(x, -y), k = Math.abs(((a / TAU) * 5 + 5.5) % 1 - 0.5) * 2; return Math.hypot(x, y) < 1.0 - k * 0.47 ? 46 : -1; },
      flower: (x, y) => { const d = Math.hypot(x, y); return d < 0.4 ? 48 : d < 0.72 + 0.24 * Math.cos(Math.atan2(y, x) * 6) ? 312 : -1; },
      nar: (x, y) => { if (y < -0.62 && y > -0.98 && Math.abs(x) < 0.2 - (y + 0.62) * 0.4 && (y > -0.78 || Math.abs((((x + 0.6) * 5) % 1) - 0.5) < 0.3)) return 340; return Math.hypot(x, (y - 0.14) * 1.12) < 0.88 ? 352 : -1; },
      planet: (x, y) => { const q = x * 0.94 + y * 0.34, p = -x * 0.34 + y * 0.94, e = Math.hypot(q / 1.12, p / 0.3); if (e < 1 && e > 0.74 && (p > 0 || Math.hypot(x, y) > 0.64)) return 40; return Math.hypot(x, y) < 0.64 ? 262 + Math.round(p * 5) * 8 : -1; }
    };
    let grid, left, total, balls, bits = [], wait, name, eaten;
    const ball = (x, y) => { const a = R() * TAU; return { x, y, vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, h: 190, tr: [] }; };
    const reset = () => {
      const old = name; while (name === old) name = R.pick(Object.keys(pics));
      grid = new Array(GW * GH).fill(null); total = 0; eaten = 0; wait = 0;
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const px = ((x + 0.5) * S - 540) / 455, py = ((y + 0.5) * S - 480) / 455, h = pics[name](px, py);
        if (h < 0 || Math.hypot(px, py) < 0.17) continue;
        grid[y * GW + x] = `hsl(${h} 88% ${64 - (py + 0.9) * 15 + ((x + y) % 2) * 4}%)`; total++;
      }
      left = total; balls = [ball(540, 480)];
    };
    reset();
    return {
      step() {
        moveBits(bits);
        for (const b of [...balls]) {
          remember(b);
          throughGrid(b, r, S, (x, y) => {
            if (x < 0 || y < 0 || x >= GW || y >= GH || !grid[y * GW + x]) return false;
            for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
              const u = x + i, w = y + j, at = w * GW + u;
              if (u < 0 || w < 0 || u >= GW || w >= GH || !grid[at] || (i && j && R() < 0.5)) continue;
              bits.push({ x: (u + 0.5) * S, y: (w + 0.5) * S, vx: R.r(-240, 240), vy: R.r(-300, 60), l: R.r(0.3, 0.8), r: 7, fill: grid[at] });
              grid[at] = null; left--; eaten++;
              if (eaten % 110 === 0 && balls.length < 7) balls.push(ball(b.x, b.y));
            }
            return true;
          });
          turn(b, R.r(-0.012, 0.012));
          // With little left, steer toward it so the ending does not drag.
          if (left < total * 0.08 && left && R() < 0.05) {
            let n = Math.floor(R() * left);
            const at = grid.findIndex(q => q && n-- === 0);
            b.vx = ((at % GW) + 0.5) * S - b.x; b.vy = (Math.floor(at / GW) + 0.5) * S - b.y;
          }
          setSpeed(b, 640);
        }
        if (!left && (wait += DT) > 1) reset();
      },
      draw(c) {
        c.fillStyle = '#14102b'; c.fillRect(0, 0, W, H);
        for (let i = 0; i < grid.length; i++) if (grid[i]) { c.fillStyle = grid[i]; c.fillRect((i % GW) * S + 1, Math.floor(i / GW) * S + 1, S - 2, S - 2); }
        for (const p of bits) { c.globalAlpha = clamp(p.l * 2.5, 0, 1); c.fillStyle = p.fill; c.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
        c.globalAlpha = 1;
        for (const b of balls) { trail(c, b, r); disc(c, b.x, b.y, r + 2, '#fff'); disc(c, b.x, b.y, r - 3, '#35d6ff'); }
      }
    };
  }

  // ---------- Brick breaker that plays itself ----------
  function breaker(seed) {
    const R = rng(seed), COLS = 12, ROWS = 9, BW = W / COLS, BH = 48, TOP = 84, PY = 884, r = 15;
    let bricks, balls, bits = [], pad, wait, hue, v, broken;
    const layouts = [() => true, (x, y) => (x + y) % 3 > 0, (x, y) => Math.abs(x - 5.5) + Math.abs(y - 4) < 7, (x, y) => y % 3 < 2, (x, y) => Math.abs(x - 5.5) > y * 0.55, (x) => x % 4 < 3];
    const reset = () => {
      const keep = R.pick(layouts);
      hue = R() * 360; bricks = []; wait = 0; broken = 0; v = 980; pad = { x: 540, w: 210, hit: 0 };
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (keep(x, y)) bricks.push({ x: x * BW, y: TOP + y * BH, h: hue + y * 22, hp: y < 1 ? 2 : 1, f: 0 });
      balls = [{ x: 540, y: 780, vx: 260, vy: -760, h: 0, tr: [], aim: 0 }];
    };
    reset();
    return {
      step() {
        moveBits(bits); pad.hit *= 0.88;
        let urgent = null;
        for (const b of balls) {
          remember(b);
          for (const ax of ['x', 'y']) {
            const k = ax === 'x' ? 'vx' : 'vy', was = b[ax];
            b[ax] += b[k] * DT;
            const i = bricks.findIndex(q => b.x + r > q.x + 2 && b.x - r < q.x + BW - 2 && b.y + r > q.y + 2 && b.y - r < q.y + BH - 2);
            if (i < 0) continue;
            const q = bricks[i];
            b[ax] = was; b[k] = -b[k]; q.f = 1;
            if (--q.hp <= 0) {
              bricks.splice(i, 1); broken++;
              spray(R, bits, q.x + BW / 2, q.y + BH / 2, 12, q.h);
              if (broken % 7 === 0 && balls.length < 7) balls.push({ x: b.x, y: b.y, vx: -b.vx, vy: b.vy, h: 0, tr: [], aim: 0 });
            }
          }
          if (b.x < r) { b.x = r; b.vx = Math.abs(b.vx); } if (b.x > W - r) { b.x = W - r; b.vx = -Math.abs(b.vx); }
          if (b.y < r) { b.y = r; b.vy = Math.abs(b.vy); }
          if (b.vy > 0) {
            const time = (PY - r - b.y) / b.vy;
            if (time > -0.02 && (!urgent || time < urgent.time)) {
              let x = b.x + b.vx * time; const span = W - 2 * r;
              x = Math.abs((((x - r) % (2 * span)) + 2 * span) % (2 * span)); if (x > span) x = 2 * span - x;
              urgent = { time, x: x + r + b.aim };
            }
            if (b.y > PY - r && b.y < PY + 34 && Math.abs(b.x - pad.x) < pad.w / 2 + r) {
              b.y = PY - r; pad.hit = 1; b.aim = R.r(-70, 70);
              const t = bricks.length ? R.pick(bricks) : { x: R() * W, y: 0 };
              b.vx = clamp(t.x + BW / 2 - b.x, -900, 900); b.vy = -Math.max(300, b.y - t.y);
            }
          }
          if (Math.abs(b.vy) < 130) b.vy = b.vy < 0 ? -130 : 130;
          setSpeed(b, v);
        }
        for (const q of bricks) q.f *= 0.85;
        if (urgent) pad.x += clamp(urgent.x - pad.x, -1700 * DT, 1700 * DT);
        pad.x = clamp(pad.x, pad.w / 2, W - pad.w / 2);
        balls = balls.filter(b => b.y < H + 40);
        if (!balls.length) balls.push({ x: pad.x, y: 800, vx: R.r(-300, 300), vy: -760, h: 0, tr: [], aim: 0 });
        v = Math.min(1200, v + 8 * DT);
        if (!bricks.length && (wait += DT) > 0.9) reset();
      },
      draw(c) {
        c.fillStyle = '#101a3a'; c.fillRect(0, 0, W, H);
        for (const q of bricks) {
          box(c, q.x + 4, q.y + 4, BW - 8, BH - 8, 9, `hsl(${q.h} 85% ${58 + q.f * 30}%)`);
          box(c, q.x + 10, q.y + 9, BW - 20, 7, 4, 'rgba(255,255,255,.4)');
          if (q.hp > 1) { c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.roundRect(q.x + 6, q.y + 6, BW - 12, BH - 12, 8); c.stroke(); }
        }
        drawBits(c, bits);
        for (const b of balls) { trail(c, { tr: b.tr, h: hue + 180 }, r); disc(c, b.x, b.y, r, '#ffffff'); }
        box(c, pad.x - pad.w / 2, PY + pad.hit * 8, pad.w, 28, 14, '#ffffff'); box(c, pad.x - pad.w / 2 + 6, PY + 6 + pad.hit * 8, pad.w - 12, 16, 8, `hsl(${hue + 180} 90% 60%)`);
      }
    };
  }

  // ---------- Four colours fighting for tiles ----------
  function turf(seed) {
    const R = rng(seed), S = 40, GW = W / S, GH = H / S, r = 17;
    const [tiles, dots] = R.pick([
      [['#ff5a6e', '#ffc93c', '#22c7b8', '#5d6bff'], ['#7d1024', '#8a5a00', '#04574f', '#151d85']],
      [['#f9a03f', '#f6e27f', '#8fd694', '#5aa9e6'], ['#87440a', '#857012', '#23662a', '#124a78']],
      [['#ff7bbf', '#b388ff', '#62d5ff', '#fff3b0'], ['#8a1452', '#47208f', '#0a5f80', '#887618']]
    ]);
    const own = new Uint8Array(GW * GH), glow = new Float32Array(GW * GH);
    for (let i = 0; i < own.length; i++) own[i] = (i % GW < GW / 2 ? 0 : 1) + (i < own.length / 2 ? 0 : 2);
    const balls = [0, 1, 2, 3].flatMap(k => [0, 1].map(() => { const a = R() * TAU; return { k, x: W * (k % 2 ? 0.75 : 0.25), y: H * (k > 1 ? 0.75 : 0.25), vx: Math.cos(a), vy: Math.sin(a) }; }));
    return {
      step() {
        for (let i = 0; i < glow.length; i++) glow[i] *= 0.9;
        for (const b of balls) {
          throughGrid(b, r, S, (x, y) => {
            const at = y * GW + x;
            if (x < 0 || y < 0 || x >= GW || y >= GH || own[at] === b.k) return false;
            own[at] = b.k; glow[at] = 1; return true;
          });
          turn(b, R.r(-0.02, 0.02)); setSpeed(b, 900);
        }
      },
      draw(c) {
        for (let i = 0; i < own.length; i++) {
          const x = (i % GW) * S, y = Math.floor(i / GW) * S;
          c.fillStyle = tiles[own[i]]; c.fillRect(x, y, S + 1, S + 1);
          if (glow[i] > 0.05) { c.fillStyle = `rgba(255,255,255,${glow[i] * 0.7})`; c.fillRect(x, y, S, S); }
        }
        for (const b of balls) { disc(c, b.x, b.y + 4, r, 'rgba(0,0,0,.2)'); disc(c, b.x, b.y, r, dots[b.k]); disc(c, b.x - 5, b.y - 6, 5, 'rgba(255,255,255,.55)'); }
      }
    };
  }

  // ---------- Ball that grows with every bounce and paints a tube ----------
  function grow(seed) {
    const R = rng(seed), CX = 540, CY = 480, OUT = 440, paint = layer();
    let b, t, wait, bits = [], base;
    const reset = () => { const a = R() * TAU; base = R() * 360; b = { x: CX, y: CY - 120, vx: Math.cos(a) * 460, vy: Math.sin(a) * 300, r: 20 }; t = 0; wait = 0; paint.fillStyle = '#0c0a1d'; paint.fillRect(0, 0, W, H); };
    reset();
    return {
      step() {
        moveBits(bits); t += DT;
        if (wait) { if ((wait += DT) > 1.3) reset(); return; }
        b.vy += 720 * DT; b.x += b.vx * DT; b.y += b.vy * DT;
        const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy) || 1;
        if (d + b.r > OUT) {
          const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          if (vn > 0) {
            b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; turn(b, R.r(-0.25, 0.25)); setSpeed(b, clamp(Math.hypot(b.vx, b.vy), 620, 980));
            spray(R, bits, CX + nx * OUT, CY + ny * OUT, 9, base + t * 40); b.r = b.r * 1.045 + 1.5;
          }
          b.x = CX + nx * (OUT - b.r); b.y = CY + ny * (OUT - b.r);
        }
        paint.lineWidth = 4; paint.strokeStyle = '#0c0a1d'; paint.fillStyle = `hsl(${base + t * 40} 90% 62%)`;
        paint.beginPath(); paint.arc(b.x, b.y, b.r, 0, TAU); paint.fill(); paint.stroke();
        if (b.r > OUT * 0.86) { wait = DT; for (let i = 0; i < 26; i++) { const a = R() * TAU, q = R() * OUT; spray(R, bits, CX + Math.cos(a) * q, CY + Math.sin(a) * q, 6, base + R() * 200, 700); } paint.fillStyle = '#0c0a1d'; paint.fillRect(0, 0, W, H); }
      },
      draw(c) {
        c.drawImage(paint.canvas, 0, 0, W, H);
        c.strokeStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(CX, CY, OUT + 6, 0, TAU); c.stroke();
        if (!wait) { disc(c, b.x, b.y, b.r, '#fff'); disc(c, b.x, b.y, b.r * 0.82, `hsl(${base + t * 40} 90% 62%)`); }
        drawBits(c, bits);
      }
    };
  }

  // ---------- Sand grid shared by the two container effects ----------
  function sandGrid(R, GW, GH, colours, back) {
    const cells = new Uint8Array(GW * GH), cv = document.createElement('canvas');
    cv.width = GW; cv.height = GH;
    const sc = cv.getContext('2d'), img = sc.createImageData(GW, GH), px = new Uint32Array(img.data.buffer), lut = new Uint32Array(64);
    const abgr = (hex, m = 1) => { const v = parseInt(hex.slice(1), 16); return ((255 << 24) | (((v & 255) * m) << 16) | ((((v >> 8) & 255) * m) << 8) | ((v >> 16) * m)) >>> 0; };
    lut[0] = abgr(back); lut[1] = abgr('#fff0d8');
    colours.forEach((h, i) => { for (let k = 0; k < 4; k++) lut[2 + i * 4 + k] = abgr(h, 0.8 + k * 0.066); });
    let dir = 1;
    return {
      cells, cv,
      grain: k => 2 + (k % colours.length) * 4 + Math.floor(R() * 4),
      flow() {
        dir = -dir;
        for (let y = GH - 2; y >= 0; y--) for (let i = 0; i < GW; i++) {
          const x = dir > 0 ? i : GW - 1 - i, at = y * GW + x, v = cells[at], b = at + GW;
          if (v < 2) continue;
          if (!cells[b]) { cells[b] = v; cells[at] = 0; continue; }
          const s = R() < 0.5 ? 1 : -1;
          for (const d of [s, -s]) if (x + d >= 0 && x + d < GW && !cells[b + d] && cells[at + d] !== 1) { cells[b + d] = v; cells[at] = 0; break; }
        }
      },
      bake() { for (let i = 0; i < cells.length; i++) px[i] = lut[cells[i]]; sc.putImageData(img, 0, 0); }
    };
  }
  const SANDS = [
    ['#ff4d6d', '#ff9f3f', '#ffd93f', '#3dd6c4', '#3b8bff'],
    ['#c1121f', '#f77f00', '#fcbf49', '#eae2b7', '#2a9d8f'],
    ['#f72585', '#9d4edd', '#4361ee', '#4cc9f0', '#ffe5a0']
  ];

  // ---------- Layered sand in a turning box ----------
  function sandbox(seed) {
    const R = rng(seed), N = 150, SIDE = 670, G = sandGrid(R, N, N, R.pick(SANDS), '#2b1b3d'), kind = Math.floor(R() * 4);
    const bar = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) G.cells[(Math.round(y0 + ((y1 - y0) * i) / n) + a) * N + Math.round(x0 + ((x1 - x0) * i) / n) + b] = 1; };
    if (kind === 0) { bar(0, 74, 62, 74); bar(85, 74, 146, 74); }
    if (kind === 1) { bar(45, 45, 65, 65); bar(103, 45, 83, 65); bar(45, 103, 65, 83); bar(103, 103, 83, 83); }
    if (kind === 2) { bar(0, 50, 95, 50); bar(52, 100, 146, 100); }
    // Turning slowly mixes the colours, so each grain is recoloured by height once they blur.
    const recolour = () => {
      let n = 0, total = 0;
      for (const v of G.cells) if (v > 1) total++;
      for (let i = 0; i < G.cells.length; i++) if (G.cells[i] > 1) G.cells[i] = G.grain(Math.min(4, Math.floor((n++ * 5) / total)));
    };
    for (let y = 70; y < N; y++) for (let x = 0; x < N; x++) if (!G.cells[y * N + x]) G.cells[y * N + x] = 2;
    recolour();
    let t = 1.6, angle = 0, turns = 0;
    const FLOW = 2.5, SPIN = 0.75;
    return {
      step() {
        t += DT;
        if (t < FLOW) { G.flow(); G.flow(); return; }
        angle = ease((t - FLOW) / SPIN) * Math.PI / 2;
        if (t >= FLOW + SPIN) {
          const old = G.cells.slice();
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) G.cells[x * N + N - 1 - y] = old[y * N + x];
          t = 0; angle = 0;
          if (++turns % 7 === 0) recolour();
        }
      },
      draw(c) {
        c.fillStyle = '#f3b562'; c.fillRect(0, 0, W, H);
        disc(c, 540, 480, 474, '#e89f45');
        G.bake();
        c.save(); c.translate(540, 480); c.rotate(angle);
        box(c, -SIDE / 2 - 18, -SIDE / 2 - 18, SIDE + 36, SIDE + 36, 22, '#fff0d8');
        c.imageSmoothingEnabled = false; c.drawImage(G.cv, -SIDE / 2, -SIDE / 2, SIDE, SIDE); c.imageSmoothingEnabled = true;
        c.restore();
      }
    };
  }

  // ---------- Sand filling a jar ----------
  function jar(seed) {
    const R = rng(seed), GW = 180, GH = 160, TOP = 22, END = 146;
    const shapes = [
      k => (k < 0.12 ? 17 : 17 + 47 * Math.sin(Math.min(1, (k - 0.12) / 0.88) * 2.75) ** 0.8),
      k => (k < 0.1 ? 14 : Math.max(10, 66 * Math.sqrt(Math.max(0, 1 - ((k - 0.55) / 0.47) ** 2)))),
      k => (k < 0.5 ? 60 - Math.max(0, k - 0.12) * 128 : 11 + (k - 0.5) * 100),
      k => (k < 0.1 ? 15 : k < 0.5 ? 15 + (k - 0.1) * 120 : 63 - (k - 0.5) * 80),
      k => (k < 0.1 ? 16 : 30 + 20 * Math.sin(k * 15) + k * 14)
    ];
    let G, t, open, pick = -1, first;
    const reset = () => {
      const old = pick; while (pick === old) pick = Math.floor(R() * shapes.length);
      G = sandGrid(R, GW, GH, R.pick(SANDS), '#0f3b4c'); t = 0; open = 0; first = R.r(0, 5) | 0;
      let prev = null;
      for (let y = TOP; y <= END; y++) {
        const w = Math.round(shapes[pick]((y - TOP) / (END - TOP))), lo = Math.min(w, prev ?? w), hi = Math.max(w, prev ?? w) + 3;
        for (let q = lo; q < hi; q++) if (q >= w) { G.cells[y * GW + 90 + q] = 1; G.cells[y * GW + 89 - q] = 1; }
        // Close the step on the row above when the jar narrows.
        if (prev !== null && w < prev) for (let q = w; q < prev + 3; q++) { G.cells[y * GW + 90 + q] = 1; G.cells[y * GW + 89 - q] = 1; }
        if (prev !== null && w > prev) for (let q = prev; q < w + 3; q++) { G.cells[(y - 1) * GW + 90 + q] = 1; G.cells[(y - 1) * GW + 89 - q] = 1; }
        if (y > END - 3) for (let q = 0; q < w; q++) { G.cells[y * GW + 90 + q] = 1; G.cells[y * GW + 89 - q] = 1; }
        prev = w;
      }
    };
    reset();
    return {
      step() {
        t += DT;
        for (let k = 0; k < 2; k++) {
          if (!open) for (let i = 0; i < 9; i++) { const at = 6 * GW + 90 + Math.round(R.r(-8, 8)); if (!G.cells[at]) G.cells[at] = G.grain(first + Math.floor(t / 1.3)); }
          for (let x = 0; x < GW; x++) if (G.cells[(GH - 1) * GW + x] > 1) G.cells[(GH - 1) * GW + x] = 0;
          G.flow();
        }
        let full = 0;
        for (let x = 84; x < 96; x++) if (G.cells[(TOP + 2) * GW + x] > 1 && G.cells[(TOP + 8) * GW + x] > 1 && G.cells[(TOP + 5) * GW + x] > 1) full++;
        if (!open && full > 10) { open = DT; for (let y = END - 2; y <= END; y++) for (let q = -12; q < 12; q++) G.cells[y * GW + 90 + q] = 0; }
        if (open && (open += DT) > 2) { let n = 0; for (let y = 0; y < GH; y += 4) for (let x = 0; x < GW; x++) if (G.cells[y * GW + x] > 1) n++; if (n < 90 || open > 14) reset(); }
      },
      draw(c) {
        G.bake(); c.imageSmoothingEnabled = false; c.drawImage(G.cv, 0, 0, W, H); c.imageSmoothingEnabled = true;
        poly(c, [[430, 0], [650, 0], [596, 46], [484, 46]], '#ffd27a');
      }
    };
  }

  return {
    W, H, DT,
    list: [
      { id: 'freeze', name: 'Շարիկը փնտրում է ելքը', make: freeze },
      { id: 'eater', name: 'Շարիկը քանդում է պատկերը', make: eater },
      { id: 'breaker', name: 'Պատ քանդել', make: breaker },
      { id: 'rings', name: 'Շարիկ և օղակներ', make: rings },
      { id: 'turf', name: 'Գույների կռիվ', make: turf },
      { id: 'grow', name: 'Աճող շարիկ', make: grow },
      { id: 'sand', name: 'Գունավոր ավազ', make: sand },
      { id: 'sandbox', name: 'Պտտվող ավազ', make: sandbox },
      { id: 'jar', name: 'Ավազով անոթ', make: jar },
      { id: 'rug', name: 'Գորգի լվացում', make: rug },
      { id: 'soap', name: 'Օճառ կտրել', make: soap }
    ]
  };
})();
