// The only shared clock is elapsed time from the two independently chosen cues.
// All local times start at the first visible sample. No stretch or last-frame padding.
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const ms = x => Math.round(x * 1000) / 1000;
export const MAX_SECONDS = 60;
export const MAX_BYTES = 9_500_000;
export function windowFor(clips, before, after) {
  if (clips.length !== 2 || clips.some(c => !Number.isFinite(c.cue) ||
    !Number.isFinite(c.duration) || c.duration <= 0 || c.cue < 0 || c.cue >= c.duration)) {
    throw new RangeError('Invalid clip or cue');
  }
  if (![before, after].every(x => Number.isFinite(x) && x >= 0)) {
    throw new RangeError('Invalid window');
  }
  const maxBefore = Math.min(...clips.map(c => c.cue));
  const maxAfter = Math.min(...clips.map(c => c.duration - c.cue));
  const start = -Math.min(maxBefore, before) || 0;
  const end = Math.min(maxAfter, after);
  return {start, end, duration: end - start, maxBefore, maxAfter};
}

export function samples(range, fps) {
  if (!(range.duration > 0 && range.duration <= MAX_SECONDS + 1e-6 && fps > 0 && fps <= 60)) {
    throw new RangeError('Invalid sample range');
  }
  // Keep real elapsed seconds. The last encoded frame can extend by less than one frame.
  const n = Math.max(1, Math.ceil(range.duration * fps - 1e-7));
  return Array.from({length: n}, (_, i) => range.start + i / fps);
}

export function exportTimes(range, fps) {
  const times = samples(range, fps);
  if (times.length < 2 || (range.end > 0 && times.at(-1) < -1e-7)) throw new Error('SHORT');
  return times;
}

export function stripTimes({start, end}) {
  // Include the cue whenever possible. Use only distinct timestamps inside [start,end).
  const last = Math.max(start, end - Math.min(0.001, (end - start) / 4));
  if (start < -0.001 && last > 0.001) return [start, 0, last];
  return [start, (start + last) / 2, last];
}

export function signed(s, places = 2) {
  const rounded = Math.abs(s).toFixed(places);
  return (Number(rounded) ? (s < 0 ? '−' : '+') : '') + rounded + 's';
}
export function clock(s) {
  const full = Math.max(0, Math.round(s * 1000));
  return String(Math.floor(full / 60000)).padStart(2, '0') + ':' +
    String(Math.floor(full / 1000) % 60).padStart(2, '0') + '.' +
    String(full % 1000).padStart(3, '0');
}
export function localTime(clip, relative) {
  return clamp(clip.cue + relative, 0, clip.duration - Math.min(1e-5, clip.duration / 2));
}
export function safeLabel(value, fallback) {
  return value.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '').trim().slice(0, 48) || fallback;
}
export function markdown(clips, range, zh) {
  const esc = s => s.replace(/[\\\x60*_{}[\]()<>#|!~&]/g, '\\$&').replace(/@/g, '@\u200b');
  const fmt = s => signed(s, 3).replace('−', '-');
  return [
    zh ? '**录屏对比**' : '**Recording comparison**',
    '',
    ...clips.map((c, i) => '- ' + 'AB'[i] + ' · ' + esc(c.label) + ' — ' +
      (zh ? '标记 ' : 'cue ') + '\x60' + clock(c.cue) + '\x60'),
    '',
    (zh ? '手动对齐 · 片段 ' : 'Manual alignment · window ') +
      '\x60' + fmt(range.start) + ' … ' + fmt(range.end) + '\x60' +
      (zh ? ' · 原速，静音。' : ' · original speed, muted.'),
  ].join('\n');
}
