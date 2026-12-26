// Reading the chosen file and writing the finished MP4, all inside the browser.
import * as MB from '../vendor/mediabunny.min.mjs';
import { W, H, drawClip, drawBackground, drawCaption } from './compose.js';

export const open = file => new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS });

export async function thumbnails(file, from, to, canvas, current) {
  const input = open(file), track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) return;
  const n = 10, w = canvas.width / n, c = canvas.getContext('2d');
  const sink = new MB.CanvasSink(track, { width: Math.ceil(w), height: canvas.height, fit: 'cover', poolSize: 2 });
  let i = 0;
  for await (const f of sink.canvasesAtTimestamps(Array.from({ length: n }, (_, k) => from + ((to - from) * (k + 0.5)) / n))) { if (!current()) return; if (f) c.drawImage(f.canvas, i * w, 0); i++; }
}

// Returns the sound of [start, end) as one AudioBuffer, or null when the file is silent.
export async function readAudio(file, start, end, forceNative = false) {
  const input = open(file), track = await input.getPrimaryAudioTrack();
  if (!track) return null;
  let out = null;
  const place = (buf, at) => {
    out ??= new AudioBuffer({ length: Math.ceil((end - start) * buf.sampleRate), numberOfChannels: Math.min(2, buf.numberOfChannels), sampleRate: buf.sampleRate });
    let to = Math.round(at * out.sampleRate), from = 0;
    if (to < 0) { from = -to; to = 0; }
    if (from >= buf.length || to >= out.length) return;
    for (let ch = 0; ch < out.numberOfChannels; ch++) out.copyToChannel(buf.getChannelData(ch).subarray(from, from + out.length - to), ch, to);
  };
  if (!forceNative && (await track.canDecode())) {
    for await (const { buffer, timestamp } of new MB.AudioBufferSink(track).buffers(start, end)) place(buffer, timestamp - start);
    return out;
  }
  // Older iPhones lack AudioDecoder: copy the packets into a small file and let Web Audio decode it.
  const codec = await track.getCodec(), config = await track.getDecoderConfig();
  const target = new MB.BufferTarget(), mp4 = new MB.Output({ format: new MB.Mp4OutputFormat(), target }), src = new MB.EncodedAudioPacketSource(codec);
  mp4.addAudioTrack(src); await mp4.start();
  const sink = new MB.EncodedPacketSink(track);
  let p = (await sink.getPacket(start)) ?? (await sink.getFirstPacket());
  const zero = p.timestamp;
  while (p && p.timestamp < end) { await src.add(p.clone({ timestamp: p.timestamp - zero }), { decoderConfig: config }); p = await sink.getNextPacket(p); }
  await mp4.finalize();
  place(await new OfflineAudioContext(1, 1, 44100).decodeAudioData(target.buffer), zero - start);
  return out;
}

export async function toSpeech(buf) {
  const ctx = new OfflineAudioContext(1, Math.ceil(buf.duration * 16000), 16000), src = ctx.createBufferSource();
  src.buffer = buf; src.connect(ctx.destination); src.start();
  return (await ctx.startRendering()).getChannelData(0);
}

export async function render({ file, start, end, crop, lines, make, seed, onProgress, signal }) {
  const input = open(file), track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error('Ֆայլի մեջ վիդեո չկա։');
  if (!(await track.canDecode())) throw new Error('Այս բրաուզերը չի կարդում վիդեոյի ձևաչափը (' + (await track.getCodec()) + ')։');
  const FPS = 30, bitrate = 8e6;
  let width = W, height = H;
  if (!(await MB.canEncodeVideo('avc', { width, height, bitrate }))) { width = 720; height = 1280; }
  if (!(await MB.canEncodeVideo('avc', { width, height, bitrate }))) throw new Error('Այս բրաուզերը չի կարող MP4 պատրաստել։ Թարմացրու iOS-ը կամ բրաուզերը։');
  onProgress(0, 'Կարդում եմ ձայնը');
  const sound = await readAudio(file, start, end);
  if (sound && !(await MB.canEncodeAudio('aac', { numberOfChannels: sound.numberOfChannels, sampleRate: sound.sampleRate, bitrate: 160000 }))) {
    (await import('../vendor/mediabunny-aac-encoder.min.mjs')).registerAacEncoder();
  }
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const c = canvas.getContext('2d', { alpha: false });
  c.scale(width / W, height / H);
  const target = new MB.BufferTarget(), out = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const vs = new MB.CanvasSource(canvas, { codec: 'avc', bitrate, keyFrameInterval: 2 });
  out.addVideoTrack(vs, { frameRate: FPS });
  const as = sound && new MB.AudioBufferSource({ codec: 'aac', bitrate: 160000 });
  if (as) out.addAudioTrack(as);
  await out.start();
  const fx = make(seed), total = Math.max(1, Math.round((end - start) * FPS)), sw = await track.getDisplayWidth(), sh = await track.getDisplayHeight();
  let i = 0, soundAt = 0, seen = false;
  const addSound = async until => {
    while (as && soundAt < until && soundAt < sound.length) {
      const n = Math.min(sound.sampleRate, sound.length - soundAt), part = new AudioBuffer({ length: n, numberOfChannels: sound.numberOfChannels, sampleRate: sound.sampleRate });
      for (let ch = 0; ch < sound.numberOfChannels; ch++) part.copyToChannel(sound.getChannelData(ch).subarray(soundAt, soundAt + n), ch);
      soundAt += n; await as.add(part);
    }
  };
  try {
    const times = (function* () { for (let k = 0; k < total; k++) yield start + k / FPS; })();
    for await (const s of new MB.VideoSampleSink(track).samplesAtTimestamps(times)) {
      if (signal.aborted) throw new DOMException('stop', 'AbortError');
      // A missing frame keeps the previous picture on the canvas.
      if (s) { seen = true; drawClip(c, (g, x, y, w, h) => s.draw(g, x, y, w, h), sw, sh, crop); s.close(); }
      else if (!seen) { c.fillStyle = '#000'; c.fillRect(0, 0, W, H / 2); }
      fx.step(); fx.step();
      drawBackground(c, fx);
      drawCaption(c, lines, start + i / FPS);
      if (sound) await addSound((i / FPS) * sound.sampleRate + 1);
      await vs.add(i / FPS, 1 / FPS);
      if (++i % 10 === 0) { onProgress(i / total, Math.round((i / total) * 100) + '%'); await new Promise(r => setTimeout(r)); }
    }
    if (sound) await addSound(sound.length);
    await out.finalize();
  } catch (e) { await out.cancel().catch(() => {}); throw e; }
  return new File([target.buffer], 'short-fabric.mp4', { type: 'video/mp4' });
}
