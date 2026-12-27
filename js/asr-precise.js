// The slower, more accurate Armenian recogniser: GigaAM Multilingual v2 (MIT), 4-bit weights.
// models/precise-encoder.onnx holds only the already simplified graph; its weights are read by byte offset straight
// from the published .onnx file, so they are never copied a second time just to be parsed.
importScripts('../vendor/ort.webgpu.min.js');
const REV = 'c5d005c6f63936b19380a10d95b991626942d4ca', FILE = 'rnnt_dynamic_encoder.q4.onnx', SIZE = 424468814, PART = 32 << 20;
const BASE = `https://huggingface.co/gaber/gigaam-multilingual-v2-web-onnx/resolve/${REV}/`;
const RATE = 16000, BLANK = 4026, FRAME = 0.04, ARMENIAN = 11;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('../vendor/', self.location).href;

// Parts are cached one by one, so a broken download continues where it stopped.
async function weights(base) {
  let store = null;
  try { store = await caches.open('short-fabric-precise-' + REV.slice(0, 8)); } catch {}
  const all = new Uint8Array(SIZE);
  for (let at = 0; at < SIZE; at += PART) {
    const end = Math.min(SIZE, at + PART), key = BASE + FILE + '?part=' + at;
    postMessage({ type: 'download', done: at, total: SIZE });
    const hit = await store?.match(key).catch(() => null);
    if (hit) { const b = await hit.arrayBuffer(); if (b.byteLength === end - at) { all.set(new Uint8Array(b), at); continue; } }
    for (let tries = 0; ; tries++) {
      try {
        const res = await fetch(base + FILE, { headers: { Range: `bytes=${at}-${end - 1}` } });
        if (res.status !== 206) throw new Error('Մոդելը չքաշվեց (' + res.status + ')');
        const reader = res.body.getReader();
        let to = at, told = at;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (to + value.length > end) throw new Error('Մոդելի ֆայլը սխալ չափի է');
          all.set(value, to); to += value.length;
          if (to - told > 1e6) { told = to; postMessage({ type: 'download', done: to, total: SIZE }); }
        }
        if (to !== end) throw new Error('Մոդելը կիսատ քաշվեց, փորձիր նորից');
        break;
      } catch (err) { if (tries === 2) throw err; await new Promise(r => setTimeout(r, 1500)); }
    }
    try { await store?.put(key, new Response(all.subarray(at, end))); } catch {}
  }
  return all;
}

// ---- Log-mel features: 320-point window, 160 hop, 64 HTK bands ----
const N = 320, BINS = 161, MELS = 64;
const win = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
const cos = Float64Array.from({ length: N }, (_, i) => Math.cos((2 * Math.PI * i) / N)), sin = Float64Array.from({ length: N }, (_, i) => Math.sin((2 * Math.PI * i) / N));
const bank = (() => {
  const top = 2595 * Math.log10(1 + 8000 / 700), p = Array.from({ length: MELS + 2 }, (_, i) => 700 * (10 ** ((top * i) / (MELS + 1) / 2595) - 1));
  return Array.from({ length: MELS }, (_, m) => {
    const row = [];
    for (let k = 0; k < BINS; k++) { const f = k * 50, v = Math.min((f - p[m]) / (p[m + 1] - p[m]), (p[m + 2] - f) / (p[m + 2] - p[m + 1])); if (v > 0) row.push([k, v]); }
    return row;
  });
})();
function features(a) {
  const T = Math.floor((a.length - N) / 160) + 1, out = new Float32Array(MELS * T), x = new Float64Array(N), pow = new Float64Array(BINS);
  for (let t = 0; t < T; t++) {
    for (let i = 0; i < N; i++) x[i] = a[t * 160 + i] * win[i];
    for (let k = 0; k < BINS; k++) {
      let re = 0, im = 0;
      for (let i = 0, j = 0; i < N; i++) { re += x[i] * cos[j]; im += x[i] * sin[j]; j += k; if (j >= N) j -= N; }
      pow[k] = re * re + im * im;
    }
    for (let m = 0; m < MELS; m++) { let s = 0; for (const [k, v] of bank[m]) s += pow[k] * v; out[m * T + t] = Math.log(Math.min(1e9, Math.max(1e-9, s))); }
  }
  return [out, T];
}

// Long pieces matter here: the model reads hard speech much better with about 30 s of context.
function pieces(x, from, to, most) {
  const F = 800, n = Math.ceil((to - from) / F), raw = new Float64Array(n), e = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const end = Math.min(to, from + (i + 1) * F); for (let j = from + i * F; j < end; j++) s += x[j] * x[j]; raw[i] = Math.sqrt(s / F); }
  for (let i = 0; i < n; i++) for (let d = -2; d <= 2; d++) e[i] += raw[i + d] ?? 0;
  const out = [], max = most * 20, min = Math.floor(max * 0.6);
  for (let i = 0; i < n;) {
    let j = n;
    if (n - i > max) { const last = Math.min(i + max, n - 40); j = i + min; for (let k = j; k < last; k++) if (e[k] < e[j]) j = k; }
    out.push([from + i * F, Math.min(to, from + j * F)]); i = j;
  }
  return out;
}

onmessage = async ({ data }) => {
  try {
    const audio = data.audio, X = ort.Tensor, ep = { executionProviders: ['wasm'] };
    // On the processor alone this model is about ten times slower, so it only runs on the graphics chip.
    if (!await navigator.gpu?.requestAdapter().catch(() => null)) throw new Error('Այս բրաուզերում ճշգրիտ ռեժիմը չի աշխատում, WebGPU չկա։ Ընտրիր «Արագ»-ը։');
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error('Ֆայլը չբացվեց (' + r.status + ')'); return r; };
    const vocab = await (await get('vocab-precise.json')).json();
    const file = async n => new Uint8Array(await (await get(`../models/precise-${n}.onnx`)).arrayBuffer());
    const [graph, predict, join] = await Promise.all([file('encoder'), file('predict'), file('join')]);
    const pre = await ort.InferenceSession.create(predict, ep), joint = await ort.InferenceSession.create(join, ep);
    let big = await weights(data.base || BASE);
    postMessage({ type: 'prepare' });
    const enc = await ort.InferenceSession.create(graph, { executionProviders: ['webgpu'], graphOptimizationLevel: 'disabled', externalData: [{ path: 'w', data: big }] });
    big = null;
    const banned = vocab.map(v => /[\u0400-\u04ff]/.test(v)), lang = new Float32Array(32);
    lang[ARMENIAN] = 1;
    const words = [];

    async function read(from, to) {
      const [f, T] = features(audio.subarray(from, to)), found = [];
      const r = await enc.run({ audio_signal: new X('float32', f, [1, MELS, T]), length: new X('int64', BigInt64Array.of(BigInt(T)), [1]), context_frames: new X('int64', BigInt64Array.of(0n), [1]), language_vector: new X('float32', lang, [1, 32]) });
      const L = Number(r.encoded_len.data[0]), H = r.head_outputs.data;
      const zero = () => new X('float32', new Float32Array(320), [1, 1, 320]);
      const next = (id, h, c) => pre.run({ x: new X('int64', BigInt64Array.of(BigInt(id)), [1, 1]), 'h.1': h, 'c.1': c });
      let s = await next(BLANK, zero(), zero()), open = true;
      for (let k = 0; k < L; k++) {
        const step = new X('float32', H.slice(k * 320, k * 320 + 320), [1, 1, 320]);
        for (let q = 0; q < 3; q++) {
          const o = (await joint.run({ enc: step, pred: s.pred })).joint.data;
          let b = BLANK;
          for (let i = 0; i < BLANK; i++) if (o[i] > o[b] && !banned[i]) b = i;
          if (b === BLANK) break;
          let piece = vocab[b];
          if (piece[0] === '▁') { open = true; piece = piece.slice(1); }
          if (piece) {
            const p = Math.exp(o[b]);
            if (open) { found.push({ text: piece, t: from / RATE + k * FRAME, p }); open = false; }
            else { const w = found[found.length - 1]; w.text += piece; if (/\p{L}/u.test(piece)) w.p = Math.min(w.p, p); }
          }
          s = await next(b, s.h, s.c);
        }
      }
      return found;
    }

    for (const [from, to] of pieces(audio, 0, audio.length, 30)) {
      postMessage({ type: 'listen', done: from / audio.length });
      if (to - from < 1600) continue;
      const found = await read(from, to);
      // Now and then the model stays silent on a whole piece; shorter cuts usually wake it up.
      if (!found.length && to - from > 4 * RATE) for (const [a, b] of pieces(audio, from, to, Math.ceil((to - from) / RATE * 0.6))) found.push(...await read(a, b));
      words.push(...found);
    }
    postMessage({ type: 'done', words: words.map(w => ({ ...w, text: w.text.replace(/եւ/g, 'և') })).filter(w => /[\p{L}\p{N}]/u.test(w.text)) });
  } catch (err) { postMessage({ type: 'error', message: String(err?.message || err) }); }
};
