// The slower, more accurate Armenian recogniser: GigaAM Multilingual v2 (MIT), 4-bit weights.
// The encoder is cut into PARTS graphs (models/precise-N.onnx) that run one after another, so only a slice of
// the weights is in memory at a time. It runs on the processor: iPhone Safari closes the page on WebGPU.
// The graphs read their weights by byte offset straight from the published .onnx file.
importScripts('../vendor/ort.wasm.min.js');
const REV = 'c5d005c6f63936b19380a10d95b991626942d4ca', FILE = 'rnnt_dynamic_encoder.q4.onnx', SIZE = 424468814, PART = 32 << 20, PARTS = 8;
const BASE = `https://huggingface.co/gaber/gigaam-multilingual-v2-web-onnx/resolve/${REV}/`;
const RATE = 16000, BLANK = 4026, FRAME = 0.04, ARMENIAN = 11;
ort.env.wasm.numThreads = 1;
// What later parts still need after each part; everything else is dropped.
const KEEP = ['encoded_len head_outputs language_vector s0 s1 s10 s11 s12 s13 s14 s15 s16 s17 s18 s19 s2 s20 s21 s22 s23 s24 s25 s26 s27 s28 s29 s3 s30 s31 s32 s33 s34 s35 s36 s37 s4 s5 s6 s7 s8 s9', 'encoded_len head_outputs s0 s1 s10 s11 s12 s13 s14 s16 s17 s18 s19 s2 s20 s21 s22 s23 s24 s27 s28 s29 s30 s31 s32 s33 s34 s36 s37 s4 s5 s6 s7 s8 s9', 'encoded_len head_outputs s0 s1 s10 s11 s12 s13 s14 s16 s17 s18 s19 s2 s20 s21 s22 s23 s24 s27 s28 s29 s30 s31 s32 s33 s34 s36 s37 s5 s6 s7 s8 s9', 'encoded_len head_outputs s0 s1 s10 s11 s12 s13 s14 s16 s17 s18 s19 s2 s21 s22 s23 s24 s27 s28 s29 s30 s31 s32 s33 s34 s36 s37 s5 s6 s7 s8 s9', 'encoded_len head_outputs s0 s1 s10 s11 s12 s13 s14 s16 s17 s18 s2 s21 s22 s23 s24 s27 s28 s29 s30 s31 s32 s33 s34 s36 s37 s5 s6 s7 s8 s9', 'encoded_len head_outputs s1 s10 s11 s12 s13 s14 s17 s2 s21 s22 s23 s24 s27 s28 s29 s30 s31 s32 s33 s34 s36 s37 s6 s7 s8 s9', 'encoded_len head_outputs s10 s11 s12 s14 s17 s2 s24 s37 s6 s7 s8 s9', 'encoded_len head_outputs'].map(q => q.split(' '));
ort.env.wasm.wasmPaths = new URL('../vendor/', self.location).href;

// The weights live in a private file on disk and are read one tensor at a time, never all 424 MB at once.
async function weights(base) {
  let file;
  try {
    const dir = await navigator.storage.getDirectory();
    file = await (await dir.getFileHandle(`precise-${REV.slice(0, 8)}.onnx`, { create: true })).createSyncAccessHandle();
  } catch { throw new Error('Մոդելը պահելու տեղ չբացվեց։ Փակիր այս էջի մյուս պատուհաններն ու գաղտնի ռեժիմը, հետո նորից փորձիր։'); }
  try {
    // An earlier version kept the parts in the browser cache; move them over instead of downloading again.
    const oldName = 'short-fabric-precise-' + REV.slice(0, 8), old = await caches.has(oldName).catch(() => false) ? await caches.open(oldName) : null;
    // Whole parts only: a broken download continues from the last finished one.
    for (let at = file.getSize() >= SIZE ? SIZE : Math.floor(file.getSize() / PART) * PART; at < SIZE; at += PART) {
      const end = Math.min(SIZE, at + PART);
      postMessage({ type: 'download', done: at, total: SIZE });
      const hit = await old?.match(BASE + FILE + '?part=' + at);
      if (hit) {
        const b = new Uint8Array(await hit.arrayBuffer());
        if (b.length === end - at) { file.write(b, { at }); file.flush(); await old.delete(BASE + FILE + '?part=' + at); continue; }
      }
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
            if (file.write(value, { at: to }) !== value.length) throw new Error('Հեռախոսում ազատ տեղ չկա');
            to += value.length;
            if (to - told > 1e6) { told = to; postMessage({ type: 'download', done: to, total: SIZE }); }
          }
          if (to !== end) throw new Error('Մոդելը կիսատ քաշվեց, փորձիր նորից');
          break;
        } catch (err) { file.truncate(at); if (tries === 2) throw err; await new Promise(r => setTimeout(r, 1500)); }
      }
      file.flush();
    }
    if (old) await caches.delete(oldName);
  } catch (err) { file.close(); throw err; }
  return file;
}
// ONNX Runtime only asks its external data for a length and for slices, so slices can come from the disk.
class OnDisk extends Uint8Array {
  get byteLength() { return SIZE; }
  subarray(from, to) {
    // One buffer for every tensor: the runtime copies it out before asking for the next.
    if (!this.room || this.room.length < to - from) this.room = new Uint8Array(Math.max(to - from, 4 << 20));
    const part = new Uint8Array(this.room.buffer, 0, to - from);
    if (this.file.read(part, { at: from }) !== part.length) throw new Error('short read');
    return part;
  }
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

// Long pieces help: the model reads hard speech better with more context.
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
  let file;
  try {
    const audio = data.audio, X = ort.Tensor, opts = { executionProviders: ['wasm'], graphOptimizationLevel: 'disabled' };
    const stage = text => postMessage({ type: 'stage', text });
    const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error('Ֆայլը չբացվեց (' + r.status + ')'); return r; };
    const vocab = await (await get('vocab-precise.json')).json();
    const model = async n => new Uint8Array(await (await get(`../models/precise-${n}.onnx`)).arrayBuffer());
    file = await weights(data.base || BASE);
    postMessage({ type: 'prepare' });
    const [graphs, predict, join] = await Promise.all([Promise.all(Array.from({ length: PARTS }, (_, p) => model(p))), model('predict'), model('join')]);
    const disk = Object.assign(new OnDisk(0), { file }), lang = new Float32Array(32);
    lang[ARMENIAN] = 1;

    // Runs every piece through part 1, then every piece through part 2, and so on: each part is opened once.
    async function encode(spans, tell) {
      const states = spans.map(([from, to]) => {
        const [f, T] = features(audio.subarray(from, to));
        return { audio_signal: new X('float32', f, [1, MELS, T]), length: new X('int64', BigInt64Array.of(BigInt(T)), [1]), context_frames: new X('int64', BigInt64Array.of(0n), [1]), language_vector: new X('float32', lang, [1, 32]) };
      });
      const sizes = spans.map(([from, to]) => to - from), all = sizes.reduce((n, q) => n + q, 0);
      for (let p = 0; p < PARTS; p++) {
        stage(`մաս ${p + 1}/${PARTS}, բացում`);
        const part = await ort.InferenceSession.create(graphs[p], { ...opts, externalData: [{ path: 'w', data: disk }] });
        let done = 0;
        for (let i = 0; i < spans.length; i++) {
          stage(`մաս ${p + 1}/${PARTS}, հաշվարկ ${i + 1}/${spans.length}`);
          const feeds = {};
          for (const n of part.inputNames) feeds[n] = states[i][n];
          Object.assign(states[i], await part.run(feeds));
          for (const n in states[i]) if (!KEEP[p].includes(n)) delete states[i][n];
          done += sizes[i];
          if (tell) postMessage({ type: 'listen', done: (p + done / all) / PARTS });
        }
        await part.release();
      }
      return states;
    }

    const pre = await ort.InferenceSession.create(predict, opts), joint = await ort.InferenceSession.create(join, opts);
    const banned = vocab.map(v => /[\u0400-\u04ff]/.test(v));
    const zero = () => new X('float32', new Float32Array(320), [1, 1, 320]);
    const next = (id, h, c) => pre.run({ x: new X('int64', BigInt64Array.of(BigInt(id)), [1, 1]), 'h.1': h, 'c.1': c });
    async function decode(state, from) {
      const L = Number(state.encoded_len.data[0]), H = state.head_outputs.data, found = [];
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
    async function read(spans, tell) {
      const states = await encode(spans, tell), out = [];
      stage('բառեր');
      for (let i = 0; i < spans.length; i++) out.push(await decode(states[i], spans[i][0]));
      return out;
    }

    const spans = pieces(audio, 0, audio.length, 30).filter(([from, to]) => to - from >= 1600);
    postMessage({ type: 'listen', done: 0 });
    const words = await read(spans, true), again = [];
    // Now and then the model stays silent on a whole piece; shorter cuts usually wake it up.
    spans.forEach(([from, to], i) => { if (!words[i].length && to - from > 4 * RATE) for (const q of pieces(audio, from, to, Math.ceil((to - from) / RATE * 0.6))) if (q[1] - q[0] >= 1600) again.push(q); });
    if (again.length) words.push(...await read(again));
    postMessage({ type: 'done', words: words.flat().sort((x, y) => x.t - y.t).map(w => ({ ...w, text: w.text.replace(/եւ/g, 'և') })).filter(w => /[\p{L}\p{N}]/u.test(w.text)) });
  } catch (err) { postMessage({ type: 'error', message: String(err?.message || err) }); }
  finally { file?.close(); }
};
