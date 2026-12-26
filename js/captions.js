// Turns recognised words into short caption lines, and keeps timing when a line is edited.
export function toLines(words, limit) {
  const lines = [];
  let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    const long = cur.length === 3 || cur.reduce((n, q) => n + q.text.length, 0) >= 15;
    // A lone short word that closes the sentence stays with the line before it.
    const tail = next && next.text.length <= 4 && /[։:]$/.test(next.text) && next.t - w.t <= 1;
    if (!next || (long && !tail) || next.t - w.t > 1 || /[։:]$/.test(w.text)) { lines.push({ words: cur }); cur = []; }
  });
  lines.forEach((l, i) => {
    l.start = l.words[0].t;
    l.end = Math.min(lines[i + 1]?.words[0].t ?? limit, l.words.at(-1).t + 1.2, limit);
    l.low = l.words.some(w => w.p < 0.4);
  });
  return lines;
}

export function retime(line, text) {
  const next = text.trim().split(/\s+/).filter(Boolean), old = line.words;
  line.words = next.map((t, i) => ({ text: t, p: 1, t: next.length === old.length ? old[i].t : line.start + ((line.end - line.start) * i) / next.length }));
  line.low = false;
}
