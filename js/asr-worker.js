// Armenian speech recognition in a worker: 16 kHz mono in, words with times out.
// Model: Chepr 2 (CC BY 4.0), from Lapillus-v2 by davitlive5 and NVIDIA's Armenian FastConformer.
importScripts('../vendor/ort.wasm.min.js');
const REV = '218db07078fed5bd7e8c91adeb9edd0e04e46079';
const BASE = `https://huggingface.co/cqwerity/chepr-armenian-2-onnx/resolve/${REV}/`;
const FILES = [['hy-encoder.int8.onnx', 171777390], ['hy-decoder_joint.int8.onnx', 5364683]];
const TOTAL = FILES.reduce((n, f) => n + f[1], 0), BLANK = 1024, RATE = 16000;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('../vendor/', self.location).href;

async function load([name, size], before) {
  const url = BASE + name;
  let store = null;
  try { store = await caches.open('short-fabric-model-' + REV.slice(0, 8)); } catch {}
  const hit = await store?.match(url).catch(() => null);
  if (hit) { const b = new Uint8Array(await hit.arrayBuffer()); if (b.length === size) return b; }
  const res = await fetch(url);
  if (!res.ok) throw new Error('Մոդելը չքաշվեց (' + res.status + ')');
  const out = new Uint8Array(size), reader = res.body.getReader();
  let at = 0, told = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > size) throw new Error('Մոդելի ֆայլը սխալ չափի է');
    out.set(value, at); at += value.length;
    if (at - told > 1e6) { told = at; postMessage({ type: 'download', done: before + at, total: TOTAL }); }
  }
  if (at !== size) throw new Error('Մոդելը կիսատ քաշվեց, փորձիր նորից');
  try { await store?.put(url, new Response(out)); } catch {}
  return out;
}

// ---- Log-mel features, matching the NeMo front end the model was trained with ----
const N = 512, BINS = 257, MELS = 80;
const win = new Float64Array(N);
for (let i = 0; i < 400; i++) win[56 + i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 399);
const bank = (() => {
  const L = Math.log(6.4) / 27, mel = h => (h < 1000 ? h / (200 / 3) : 15 + Math.log(h / 1000) / L), hz = m => (m < 15 ? (m * 200) / 3 : 1000 * Math.exp(L * (m - 15)));
  const p = Array.from({ length: MELS + 2 }, (_, i) => hz((mel(8000) * i) / (MELS + 1)));
  return Array.from({ length: MELS }, (_, m) => {
    const row = [];
    for (let k = 0; k < BINS; k++) {
      const f = (k * 8000) / 256, v = Math.max(0, Math.min((f - p[m]) / (p[m + 1] - p[m]), (p[m + 2] - f) / (p[m + 2] - p[m + 1])));
      if (v > 0) row.push([k, (v * 2) / (p[m + 2] - p[m])]);
    }
    return row;
  });
})();
const rev = new Uint16Array(N), cos = new Float64Array(N / 2), sin = new Float64Array(N / 2);
for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < 9; b++) if (i & (1 << b)) r |= 256 >> b; rev[i] = r; }
for (let i = 0; i < N / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / N); sin[i] = -Math.sin((2 * Math.PI * i) / N); }
function fft(re, im) {
  for (let len = 2; len <= N; len *= 2) {
    const half = len / 2, step = N / len;
    for (let i = 0; i < N; i += len) for (let j = 0; j < half; j++) {
      const a = i + j, b = a + half, c = cos[j * step], s = sin[j * step], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
function features(a) {
  const T = Math.floor(a.length / 160), out = new Float32Array(MELS * T), re = new Float64Array(N), im = new Float64Array(N), pow = new Float64Array(BINS);
  const at = i => (i < 0 || i >= a.length ? 0 : i ? a[i] - 0.97 * a[i - 1] : a[0]);
  for (let t = 0; t < T; t++) {
    im.fill(0);
    for (let i = 0; i < N; i++) re[rev[i]] = win[i] ? win[i] * at(t * 160 - 256 + i) : 0;
    fft(re, im);
    for (let k = 0; k < BINS; k++) pow[k] = re[k] * re[k] + im[k] * im[k];
    for (let m = 0; m < MELS; m++) { let s = 0; for (const [k, v] of bank[m]) s += pow[k] * v; out[m * T + t] = Math.log(s + 2 ** -24); }
  }
  for (let m = 0; m < MELS; m++) {
    let mean = 0, dev = 0;
    for (let t = 0; t < T; t++) mean += out[m * T + t];
    mean /= T;
    for (let t = 0; t < T; t++) dev += (out[m * T + t] - mean) ** 2;
    dev = Math.sqrt(dev / Math.max(1, T - 1)) + 1e-5;
    for (let t = 0; t < T; t++) out[m * T + t] = (out[m * T + t] - mean) / dev;
  }
  return [out, T];
}

// Cut long audio at its quietest moments so no word is split.
function pieces(x) {
  const F = 800, n = Math.ceil(x.length / F), raw = new Float64Array(n), e = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const end = Math.min(x.length, (i + 1) * F); for (let j = i * F; j < end; j++) s += x[j] * x[j]; raw[i] = Math.sqrt(s / F); }
  for (let i = 0; i < n; i++) for (let d = -2; d <= 2; d++) e[i] += raw[i + d] ?? 0;
  const out = [];
  for (let i = 0; i < n;) {
    let j = n;
    if (n - i > 320) { j = i + 140; for (let k = i + 140; k < i + 300; k++) if (e[k] < e[j]) j = k; }
    out.push([i * F, Math.min(x.length, j * F)]); i = j;
  }
  return out;
}

onmessage = async ({ data: audio }) => {
  try {
    const vocab = await (await fetch('vocab.json')).json();
    const opts = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
    postMessage({ type: 'download', done: 0, total: TOTAL });
    const small = await load(FILES[1], 0);
    let big = await load(FILES[0], FILES[1][1]);
    postMessage({ type: 'prepare' });
    const enc = await ort.InferenceSession.create(big, opts);
    big = null;
    const dec = await ort.InferenceSession.create(small, opts);
    const X = ort.Tensor, words = [], cuts = pieces(audio);
    for (const [from, to] of cuts) {
      postMessage({ type: 'listen', done: from / audio.length });
      if (to - from < 1600) continue;
      const [f, T] = features(audio.subarray(from, to));
      const e = (await enc.run({ audio_signal: new X('float32', f, [1, MELS, T]), length: new X('int64', BigInt64Array.of(BigInt(T)), [1]) })).outputs;
      const D = e.dims[1], L = e.dims[2], zero = () => new X('float32', new Float32Array(640), [1, 1, 640]);
      let s1 = zero(), s2 = zero(), last = BLANK, fresh = true;
      for (let k = 0; k < L; k++) {
        const v = new Float32Array(D);
        for (let d = 0; d < D; d++) v[d] = e.data[d * L + k];
        const step = new X('float32', v, [1, D, 1]);
        for (let q = 0; q < 8; q++) {
          const r = await dec.run({ encoder_outputs: step, targets: new X('int32', Int32Array.of(last), [1, 1]), target_length: new X('int32', Int32Array.of(1), [1]), input_states_1: s1, input_states_2: s2 });
          const o = r.outputs.data;
          let b = 0, sum = 0;
          for (let i = 1; i < o.length; i++) if (o[i] > o[b]) b = i;
          if (b === BLANK) break;
          for (let i = 0; i < o.length; i++) sum += Math.exp(o[i] - o[b]);
          const piece = vocab[b], p = 1 / sum;
          if (piece[0] === '▁' || fresh || !words.length) words.push({ text: piece.replace('▁', ''), t: Math.max(0, from / RATE + k * 0.08 - 0.08), p });
          else { const w = words[words.length - 1]; w.text += piece; w.p = Math.min(w.p, p); }
          fresh = false; last = b; s1 = r.output_states_1; s2 = r.output_states_2;
        }
      }
    }
    postMessage({ type: 'done', words: words.map(w => ({ ...w, text: w.text.replace(/եւ/g, 'և') })).filter(w => /[\p{L}\p{N}]/u.test(w.text)) });
  } catch (err) { postMessage({ type: 'error', message: String(err?.message || err) }); }
};
