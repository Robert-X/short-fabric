import { W, H, HALF, zoomRange, place, drawClip, drawBackground, drawCaption } from './compose.js';
import { toLines, retime } from './captions.js';
import { thumbnails, readAudio, toSpeech, render } from './media.js';

const VERSION = 5;
const $ = id => document.getElementById(id), MAX = 180, MIN = 1;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const seedNow = () => (Math.random() * 2 ** 32) >>> 0;
const v = $('vid'), view = $('view'), g = $('cv').getContext('2d', { alpha: false });
document.fonts.load('900 80px "Noto Arm"', 'Ա').catch(() => {});

let file, url, dur = 0, a = 0, b = 0, crop = { z: 1, x: 0.5, y: 0.5 }, lines = [], capsOn = true, heard = null, w0 = 0, w1 = 1, strip = 0;
let size = [0, 0], parked = false, back = false, retried = false; // see parkVideo
let bg = BG.list[0], seed = seedNow(), fx, tab = 'trim', dirty = true, last = 0, debt = 0, worker = null, loaded = 0;

// ---------- Home: the lower half shows a live background ----------
{
  const d = $('demo').getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  d.scale(720 / BG.W, 640 / BG.H);
  const show = BG.list[0].make(seedNow());
  for (let i = 0; i < 240; i++) show.step();
  let then = 0, owe = 0;
  const loop = now => {
    if ($('home').hidden) { requestAnimationFrame(loop); return; }
    owe = Math.min(0.1, owe + (now - then) / 1000); then = now;
    while (owe >= BG.DT) { show.step(); owe -= BG.DT; }
    show.draw(d);
    if (!still) requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---------- Opening a file ----------
$('file').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  $('homeErr').hidden = true;
  if (url) URL.revokeObjectURL(url);
  file = f; url = URL.createObjectURL(f); loaded++; parked = back = retried = false; $('edit').hidden = true; $('home').hidden = false;
  v.muted = true; v.src = url; v.load();
  // iPhones only decode the first picture once playback has started.
  v.play().then(() => { if ($('edit').hidden || !view.classList.contains('playing')) v.pause(); }).catch(() => {});
};
// The phone needs all its memory for the accurate model, so the video is let go while it works.
const parkVideo = () => { parked = true; v.removeAttribute('src'); v.load(); };
const bringVideo = () => { parked = false; back = true; v.muted = true; v.src = url; v.load(); v.play().then(() => { if (!view.classList.contains('playing')) v.pause(); }).catch(() => {}); };
v.onerror = () => {
  if (!url || parked) return;
  // A video that was already open can be dropped by the phone when memory is short: open it again and stay here.
  if (!$('edit').hidden && !retried) { retried = true; pause(); if (!worker) bringVideo(); else parked = true; return; } $('homeErr').textContent = 'Այս վիդեոն չի բացվում։ Փորձիր MP4 կամ MOV ֆայլ։'; $('homeErr').hidden = false; $('edit').hidden = true; $('home').hidden = false; };
v.onloadedmetadata = () => {
  if (back) { back = retried = false; seek(a); return; }
  if (!Number.isFinite(v.duration) || !v.videoWidth) { v.onerror(); return; }
  dur = v.duration; size = [v.videoWidth, v.videoHeight]; a = 0; b = Math.min(dur, 30); lines = []; heard = null; crop = { z: 1, x: 0.5, y: 0.5 };
  $('home').hidden = true; $('edit').hidden = false;
  $('near').setAttribute('aria-pressed', false); $('near').hidden = dur < 60;
  setWindow(0, dur);
  stopWorker(); capState(); restart(); showTab('trim'); syncTrim(); syncZoom();
};
$('back').onclick = () => { pause(); stopWorker(); $('edit').hidden = true; $('home').hidden = false; };

// ---------- Preview ----------
const restart = () => { fx = bg.make(seed); debt = 0; dirty = true; };
const pause = () => { v.pause(); view.classList.remove('playing'); dirty = true; };
const seek = t => { v.currentTime = clamp(t, 0, Math.max(0, dur - 0.05)); dirty = true; };
const play = () => {
  if (parked) return;
  if (v.currentTime < a - 0.05 || v.currentTime >= b - 0.1) { seek(a); restart(); }
  v.muted = false; view.classList.add('playing');
  v.play().catch(() => pause());
};
v.onseeked = v.onloadeddata = () => { dirty = true; };
v.onended = () => { if (view.classList.contains('playing')) { seek(a); restart(); v.play().catch(() => pause()); } };
$('play').onclick = () => (view.classList.contains('playing') ? pause() : play());

const frame = now => {
  requestAnimationFrame(frame);
  const d = Math.min(0.1, (now - last) / 1000);
  last = now;
  if ($('edit').hidden || !fx || $('out').open) return;
  const on = view.classList.contains('playing');
  if (on && v.currentTime >= b) { seek(a); restart(); }
  if (on && !v.paused) { debt += d; while (debt >= BG.DT) { fx.step(); debt -= BG.DT; } }
  if (!on && !dirty) return;
  dirty = false;
  g.setTransform(720 / W, 0, 0, 1280 / H, 0, 0);
  if (v.readyState >= 2) drawClip(g, (c, x, y, w, h) => c.drawImage(v, x, y, w, h), ...size, crop);
  drawBackground(g, fx);
  if (capsOn) drawCaption(g, lines, v.currentTime);
  $('head').style.left = clamp(at(v.currentTime), 0, 100) + '%';
  if (tab === 'caps') [...$('lines').children].forEach((li, i) => li.classList.toggle('now', v.currentTime >= lines[i].start && v.currentTime < lines[i].end));
};
requestAnimationFrame(frame);

// ---------- Tabs ----------
const showTab = t => {
  tab = t;
  document.querySelectorAll('#tabs button').forEach(q => q.setAttribute('aria-selected', q.dataset.t === t));
  document.querySelectorAll('#panel section').forEach(q => { q.hidden = q.dataset.p !== t; });
  $('panel').scrollTop = 0;
  view.classList.toggle('top', t === 'trim' || t === 'crop');
  view.classList.toggle('pan', t === 'crop');
  if (t === 'crop') pause();
  dirty = true;
};
$('tabs').onclick = e => { if (e.target.dataset.t) showTab(e.target.dataset.t); };

// ---------- Trim ----------
// The strip shows [w0, w1]: the whole video, or a close-up around the chosen part.
const at = t => ((t - w0) / (w1 - w0)) * 100;
function setWindow(from, to) {
  w0 = Math.max(0, from); w1 = Math.min(dur, to);
  const mine = ++strip, c = $('thumbs').getContext('2d');
  c.fillStyle = '#1b0914'; c.fillRect(0, 0, 720, 104);
  thumbnails(file, w0, w1, $('thumbs'), () => mine === strip).catch(() => {});
}
function closeUp() { if ($('near').getAttribute('aria-pressed') === 'true') { const m = Math.max(4, (b - a) * 0.35); setWindow(a - m, b + m); } }
$('near').onclick = () => {
  const on = $('near').getAttribute('aria-pressed') !== 'true';
  $('near').setAttribute('aria-pressed', on);
  on ? closeUp() : setWindow(0, dur);
  syncTrim();
};
function syncTrim() {
  if (a < w0 || b > w1) closeUp();
  const l = at(a), r = at(b);
  $('hL').style.left = $('sel').style.left = l + '%'; $('hR').style.left = r + '%';
  $('offL').style.width = l + '%'; $('offR').style.width = $('sel').style.right = 100 - r + '%';
  $('oA').textContent = clock(a); $('oB').textContent = clock(b);
  $('len').textContent = `Տևողությունը՝ ${clock(b - a)}։ Ամենաշատը 3 րոպե։`;
  for (const [id, t] of [['hL', a], ['hR', b]]) { $(id).setAttribute('aria-valuenow', t.toFixed(1)); $(id).setAttribute('aria-valuemin', 0); $(id).setAttribute('aria-valuemax', dur.toFixed(1)); $(id).setAttribute('aria-valuetext', clock(t)); }
  capState(); dirty = true;
}
function setEdge(edge, t) {
  const min = Math.min(MIN, dur);
  if (edge === 'a') { a = clamp(t, 0, dur - min); b = clamp(b, a + min, Math.min(dur, a + MAX)); }
  else { b = clamp(t, min, dur); a = clamp(a, Math.max(0, b - MAX), b - min); }
  syncTrim();
}
for (const [id, edge] of [['hL', 'a'], ['hR', 'b']]) {
  const h = $(id);
  let grab = null;
  h.onpointerdown = e => { pause(); h.setPointerCapture(e.pointerId); grab = e.clientX - (h.getBoundingClientRect().left + (edge === 'a' ? 29 : 15)); };
  h.onpointermove = e => {
    if (grab === null) return;
    const q = $('strip').getBoundingClientRect();
    setEdge(edge, clamp(w0 + ((e.clientX - grab - q.left) / q.width) * (w1 - w0), w0, w1));
    seek(edge === 'a' ? a : b - 0.1);
  };
  h.onpointerup = h.onpointercancel = () => { if (grab !== null) { grab = null; closeUp(); syncTrim(); seek(a); restart(); } };
  h.onkeydown = e => { const s = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key]; if (s) setEdge(edge, (edge === 'a' ? a : b) + s); };
}
$('strip').onpointerdown = e => { if (e.target.closest('button')) return; const q = $('strip').getBoundingClientRect(); pause(); seek(w0 + ((e.clientX - q.left) / q.width) * (w1 - w0)); };
document.querySelectorAll('.nudge').forEach(n => { n.onclick = e => {
  if (!e.target.dataset.d) return;
  const edge = n.dataset.e;
  pause(); setEdge(edge, (edge === 'a' ? a : b) + +e.target.dataset.d); seek(edge === 'a' ? a : b - 0.1);
}; });
$('setA').onclick = () => { const t = v.currentTime; pause(); setEdge('a', t); };
$('setB').onclick = () => { const t = v.currentTime; pause(); setEdge('b', t); };

// ---------- Crop ----------
const zRange = () => zoomRange(...size);
function syncZoom() { const [lo, hi] = zRange(); $('zoom').value = Math.log(crop.z / lo) / Math.log(hi / lo); dirty = true; }
function setZoom(z) { const [lo, hi] = zRange(); crop.z = clamp(z, lo, hi); syncZoom(); }
$('zoom').oninput = e => { const [lo, hi] = zRange(); crop.z = lo * (hi / lo) ** +e.target.value; dirty = true; };
$('fill').onclick = () => { crop = { z: 1, x: 0.5, y: 0.5 }; syncZoom(); };
$('whole').onclick = () => { crop = { z: zRange()[0], x: 0.5, y: 0.5 }; syncZoom(); };
const fingers = new Map();
view.addEventListener('pointerdown', e => { if (tab !== 'crop') return; view.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
view.addEventListener('pointermove', e => {
  const was = fingers.get(e.pointerId);
  if (!was) return;
  const other = [...fingers].find(([id]) => id !== e.pointerId)?.[1], now = [e.clientX, e.clientY];
  if (other) {
    const d = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) || 1;
    setZoom((crop.z * d(now, other)) / d(was, other));
  }
  const k = W / view.clientWidth / (other ? 2 : 1), p = place(crop, ...size);
  // Start from what is on screen, so a drag past the edge has no dead zone on the way back.
  const move = (axis, size, box, at, delta) => { if (size > box) crop[axis] = clamp((box / 2 - at - delta) / size, box / 2 / size, 1 - box / 2 / size); };
  move('x', p.w, W, p.x, (now[0] - was[0]) * k); move('y', p.h, HALF, p.y, (now[1] - was[1]) * k);
  fingers.set(e.pointerId, now); dirty = true;
});
for (const t of ['pointerup', 'pointercancel']) view.addEventListener(t, e => fingers.delete(e.pointerId));
view.addEventListener('wheel', e => { if (tab === 'crop') { e.preventDefault(); setZoom(crop.z * Math.exp(-e.deltaY / 500)); } }, { passive: false });

// ---------- Captions ----------
const NOTES = {
  fast: 'Առաջին անգամ կքաշվի հայերենի մոդելը (մոտ 180 ՄԲ)։ Ավելի լավ է Wi‑Fi-ով։',
  precise: 'Խոսակցականն ավելի լավ է հասկանում, բայց դանդաղ է։ Առաջին անգամ կքաշվի մոտ 430 ՄԲ, միայն Wi‑Fi-ով։ Էջը բաց պահիր։',
};
let mode = 'fast', wake = null;
const setMode = m => { mode = m; for (const q of $('modes').children) q.setAttribute('aria-pressed', q.dataset.m === m); capState(); };
$('version').textContent = 'Տարբերակ ' + VERSION;
$('modes').onclick = e => { const m = e.target.dataset.m; if (m && !worker) setMode(m); };
// The phone closes a page that runs out of memory without telling it, so leave a mark to find after the reload.
const mark = step => { try { step ? localStorage.setItem('precise-running', step) : localStorage.removeItem('precise-running'); } catch {} };
try {
const step = localStorage.getItem('precise-running');
  if (step) { mark(''); $('homeErr').textContent = `Էջը փակվեց ճշգրիտ ռեժիմի ժամանակ (քայլը՝ ${step})։ Հավանաբար հեռախոսի հիշողությունը չհերիքեց։ Փակիր մյուս հավելվածներն ու փորձիր կարճ կտորով, կամ ընտրիր «Արագ»-ը։`; $('homeErr').hidden = false; }
} catch {}
addEventListener('pagehide', () => mark('')); // an ordinary close is not a crash
function capState() {
  const covers = heard && a >= heard[0] - 0.05 && b <= heard[1] + 0.05;
  $('capStart').hidden = !!worker || !!covers; $('capWork').hidden = !worker; $('capDone').hidden = !!worker || !heard; $('modes').hidden = !!worker;
  $('capNote').textContent = NOTES[mode];
  if (heard && !covers) $('capNote').textContent = 'Կտորի սահմանները մեծացրել ես։ Նորից ճանաչիր, որ նոր մասն էլ քափշն ունենա։ Քո ուղղումները կփոխարինվեն։';
}
function stopWorker() { worker?.terminate(); worker = null; mark(''); wake?.release(); wake = null; if (parked) bringVideo(); }
async function recognise() {
  if (worker) return;
  pause(); $('capErr').hidden = true;
  const precise = mode === 'precise', lock = precise && await navigator.wakeLock?.request('screen').catch(() => null);
  if (worker) { lock?.release(); return; }
  wake = lock || null;
  const job = (worker = new Worker((precise ? 'js/asr-precise.js?v=' : 'js/asr-worker.js?v=') + VERSION)), from = a, to = b;
  capState(); $('capBar').removeAttribute('value'); $('capMsg').textContent = 'Կարդում եմ ձայնը';
  const fail = text => { if (worker !== job) return; stopWorker(); $('capErr').textContent = text; $('capErr').hidden = false; capState(); };
  job.onerror = e => fail('Ճանաչումը չստացվեց։ ' + (e.message || ''));
  job.onmessage = ({ data: m }) => {
    if (worker !== job) return;
    if (precise && m.type !== 'done') mark(m.type === 'stage' ? m.text : m.type === 'prepare' ? 'մոդելի բացում' : m.type === 'listen' ? 'մոդելը բացվեց' : 'քաշում');
    if (m.type === 'download') { $('capBar').value = m.done / m.total; $('capMsg').textContent = `Քաշում եմ հայերենի մոդելը՝ ${Math.round(m.done / 1e6)} / ${Math.round(m.total / 1e6)} ՄԲ`; }
    if (m.type === 'prepare') { $('capBar').removeAttribute('value'); $('capMsg').textContent = precise ? 'Պատրաստում եմ մոդելը, կարող է մինչև մեկ րոպե տևել' : 'Պատրաստում եմ մոդելը'; }
    if (m.type === 'listen') { $('capBar').value = m.done; $('capMsg').textContent = `Լսում եմ՝ ${Math.round(m.done * 100)}%`; }
    if (m.type === 'error') fail('Ճանաչումը չստացվեց։ ' + m.message);
    if (m.type === 'done') {
      stopWorker(); // frees the model's memory before the export
      lines = toLines(m.words.map(w => ({ ...w, t: w.t + from })), to); heard = [from, to];
      if (!lines.length) { $('capErr').textContent = 'Այս հատվածում խոսք չգտա։'; $('capErr').hidden = false; }
      listLines(); capState(); seek(a); restart();
    }
  };
  try {
    const sound = await readAudio(file, from, to);
    if (!sound) { fail('Այս վիդեոն ձայն չունի։'); return; }
    const pcm = await toSpeech(sound);
    if (worker !== job) return;
    if (precise) { mark('սկիզբ'); parkVideo(); }
    job.postMessage(precise ? { audio: pcm, piece: matchMedia('(pointer:coarse)').matches ? 15 : 30 } : pcm, [pcm.buffer]);
  } catch (e) { fail('Ձայնը չկարդացվեց։ ' + (e.message || e)); }
}
$('make').onclick = $('again').onclick = recognise;
$('capOn').onclick = () => { capsOn = !capsOn; $('capOn').setAttribute('aria-pressed', capsOn); dirty = true; };
function listLines() {
  $('lines').replaceChildren(...lines.map(l => {
    const li = document.createElement('li'), t = document.createElement('button'), i = document.createElement('input'), x = document.createElement('button');
    li.classList.toggle('low', l.low);
    t.type = x.type = 'button'; t.textContent = clock(l.start); t.onclick = () => { pause(); seek(l.start + 0.02); };
    i.value = l.words.map(w => w.text).join(' '); i.setAttribute('aria-label', 'Քափշն ' + clock(l.start));
    i.onfocus = () => { pause(); seek(l.start + 0.02); };
    i.oninput = () => { retime(l, i.value); li.classList.remove('low'); dirty = true; };
    x.textContent = '✕'; x.setAttribute('aria-label', 'Ջնջել տողը');
    x.onclick = () => { lines.splice(lines.indexOf(l), 1); li.remove(); dirty = true; };
    li.append(t, i, x);
    return li;
  }));
}

// ---------- Background ----------
$('bgs').innerHTML = BG.list.map(q => `<button type="button" data-b="${q.id}">${q.name}</button>`).join('');
const pickBg = id => { bg = BG.list.find(q => q.id === id); [...$('bgs').children].forEach(q => q.setAttribute('aria-pressed', q.dataset.b === id)); };
pickBg(bg.id);
const showBg = () => { restart(); if (!view.classList.contains('playing')) play(); };
$('bgs').onclick = e => { if (e.target.dataset.b) { pickBg(e.target.dataset.b); showBg(); } };
$('reseed').onclick = () => { seed = seedNow(); showBg(); };

// ---------- Export ----------
let ctl = null, made = null, madeUrl = null;
const pane = id => ['working', 'ready', 'failed'].forEach(q => { $(q).hidden = q !== id; });
$('go').onclick = async () => {
  if (worker) { showTab('caps'); return; }
  pause(); pane('working'); $('bar').value = 0; $('msg').textContent = ''; $('out').showModal();
  const mine = (ctl = new AbortController());
  let lock = null;
  try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  try {
    await document.fonts.load('900 80px "Noto Arm"', 'Ա');
    const f = await render({ file, start: a, end: b, crop, lines: capsOn ? lines : [], make: bg.make, seed, signal: mine.signal, onProgress: (p, t) => { $('bar').value = p; $('msg').textContent = t; } });
    if (mine.signal.aborted) return;
    made = f;
    if (madeUrl) URL.revokeObjectURL(madeUrl);
    $('res').src = madeUrl = URL.createObjectURL(f);
    pane('ready');
  } catch (e) {
    if (mine.signal.aborted) return;
    $('why').textContent = e?.message || String(e); pane('failed');
  } finally { lock?.release().catch(() => {}); }
};
const closeOut = () => { ctl?.abort(); $('res').pause(); $('out').close(); restart(); };
$('stop').onclick = $('close').onclick = $('failBack').onclick = closeOut;
$('out').oncancel = e => { e.preventDefault(); closeOut(); };
$('save').onclick = async () => {
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [made] })) {
    try { await navigator.share({ files: [made] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const l = document.createElement('a'); l.href = madeUrl; l.download = made.name; l.click();
};
