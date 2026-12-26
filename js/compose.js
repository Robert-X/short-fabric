// Draws one output frame. The preview and the export both use this, so they always match.
export const W = 1080, H = 1920, HALF = 960;

export const zoomRange = (sw, sh) => {
  const cover = Math.max(W / sw, HALF / sh), contain = Math.min(W / sw, HALF / sh);
  return [contain / cover, 4];
};

// crop: { z: zoom where 1 fills the half, x, y: which point of the video sits in the middle (0..1) }
export function place(crop, sw, sh) {
  const s = Math.max(W / sw, HALF / sh) * crop.z, w = sw * s, h = sh * s;
  const fit = (size, box, at) => (size <= box ? (box - size) / 2 : Math.min(0, Math.max(box - size, box / 2 - at * size)));
  return { x: fit(w, W, crop.x), y: fit(h, HALF, crop.y), w, h };
}

const tiny = document.createElement('canvas');
tiny.width = 27; tiny.height = 24;
const tc = tiny.getContext('2d');

// paint(ctx, x, y, w, h) draws the whole source picture into that rectangle.
export function drawClip(c, paint, sw, sh, crop) {
  const p = place(crop, sw, sh);
  c.save();
  c.beginPath(); c.rect(0, 0, W, HALF); c.clip();
  if (p.w < W - 1 || p.h < HALF - 1) {
    // Safari has no canvas blur, so a tiny copy scaled up stands in for it.
    const k = Math.max(27 / sw, 24 / sh) * 1.15;
    paint(tc, (27 - sw * k) / 2, (24 - sh * k) / 2, sw * k, sh * k);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(tiny, 0, 0, W, HALF);
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, 0, W, HALF);
  }
  paint(c, p.x, p.y, p.w, p.h);
  c.restore();
}

export function drawBackground(c, fx) {
  c.save(); c.translate(0, HALF);
  c.beginPath(); c.rect(0, 0, W, HALF); c.clip();
  fx.draw(c);
  c.restore();
}

export function drawCaption(c, lines, time) {
  const line = lines.find(l => time >= l.start && time < l.end);
  if (!line || !line.words.length) return;
  const shown = line.words.map(w => w.text.replace(/[։:]$/, ''));
  let now = 0;
  line.words.forEach((w, i) => { if (time >= w.t) now = i; });
  const font = size => { c.font = `900 ${size}px "Noto Arm", system-ui, sans-serif`; };
  c.save();
  c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round';
  font(86);
  const width = list => c.measureText(list.join(' ')).width;
  let rows = [shown];
  if (width(shown) > 960 && shown.length > 1) {
    let best = 1, gap = Infinity;
    for (let i = 1; i < shown.length; i++) { const d = Math.abs(width(shown.slice(0, i)) - width(shown.slice(i))); if (d < gap) { gap = d; best = i; } }
    rows = [shown.slice(0, best), shown.slice(best)];
  }
  const size = Math.min(86, (86 * 960) / Math.max(...rows.map(width)));
  font(size);
  const space = c.measureText(' ').width;
  for (const pass of ['stroke', 'fill']) {
    let n = 0;
    rows.forEach((row, r) => {
      let x = (W - width(row)) / 2;
      const y = HALF + (r - (rows.length - 1) / 2) * size * 1.18;
      for (const word of row) {
        if (pass === 'stroke') { c.strokeStyle = '#160a14'; c.lineWidth = size * 0.24; c.strokeText(word, x, y); }
        else { c.fillStyle = n === now ? '#ffd52e' : '#ffffff'; c.fillText(word, x, y); }
        x += c.measureText(word).width + space; n++;
      }
    });
  }
  c.restore();
}
