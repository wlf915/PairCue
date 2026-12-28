import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { encodeVideo, canvas, png, breathe } from '../shared/video.js';
import { MAX_BYTES, signed, clock, localTime, exportTimes, stripTimes, clamp } from './time.js';
import { fit, pairs } from './source.js';

const ink = '#16191f';
const colors = ['#ffbf80', '#a6edd2'];
const font = 'system-ui, "PingFang SC", "Microsoft YaHei", sans-serif';
const mono = 'ui-monospace, Menlo, Consolas, monospace';
const even = n => Math.round(n / 2) * 2;
function text(ctx, s, x, y, size, color, width, align = 'left', numeric = false) {
  ctx.font = (numeric ? '500 ' : '650 ') + Math.round(size) + 'px ' + (numeric ? mono : font);
  ctx.textBaseline = 'middle';
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(s, x, y, width);
}
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function tag(ctx, i, label, x, y, w, size) {
  const box = Math.round(size * 1.42);
  ctx.beginPath();
  ctx.roundRect(x, y - box/2, box, box, size * 0.29);
  ctx.fillStyle = colors[i];
  ctx.fill();
  text(ctx, 'AB'[i], x + box/2, y, size * .88, ink, box, 'center');
  text(ctx, label, x + box * 1.4, y, size, '#fff', w - box * 1.4);
}

// Use the widest natural height, capped so phone recordings still fit a desktop viewer.
function heightRatio(clips) {
  return clamp(Math.max(...clips.map(c => c.height / c.width)), .45, 1.85);
}
function dimensions(clips, requestedWidth) {
  const ratio = heightRatio(clips);
  const width = even(Math.min(requestedWidth, 1400 / (ratio / 2 + .111)));
  const height = even(width * (.48 * ratio + .11));
  return {width, height};
}

function composite(ctx, clips, range, time, frames) {
  const {width:w, height:h} = ctx.canvas;
  const pad = Math.round(w * .013);
  const cell = Math.floor((w - 3 * pad) / 2);
  const top = Math.round(w * .053);
  const ph = h - top - Math.round(w * .057);
  rect(ctx, 0, 0, w, h, ink);
  clips.forEach((c,i) => {
    const x = pad + i * (cell + pad);
    rect(ctx, x, top, cell, ph, '#0b0c10');
    fit(ctx, frames[i], x, top, cell, ph);
    tag(ctx, i, c.label, x, top/2, cell * .64, w * .02);
    text(ctx, clock(localTime(c,time)), x+cell, top/2, w*.016, '#e1e4e8', cell*.33, 'right', true);
  });
  const lineY = h - w*.028;
  const barX = w*.145, barW = w*.705;
  const zero = barX - barW * range.start / range.duration;
  const elapsed = (time - range.start) / range.duration;
  text(ctx, signed(time, 3), pad, lineY, w*.018, '#fff', w*.122, 'left', true);
  text(ctx, 'cue = 0s', w-pad, lineY, w*.016, '#acedd3', w*.12, 'right', true);
  rect(ctx, barX, lineY-2, barW, 4, '#525964');
  rect(ctx, barX, lineY-2, barW*elapsed, 4, '#eff1f3');
  rect(ctx, zero-1, lineY-w*.01, 2, w*.02, colors[1]);
  ctx.beginPath();
  ctx.arc(barX + barW*elapsed, lineY, w*.005, 0, 2*Math.PI);
  ctx.fillStyle = 'white';
  ctx.fill();
}

function frameFactory(clips, range, times) {
  return async function* frames(ctx, signal) {
    for await (const {time, frames} of pairs(clips, times, signal)) {
      composite(ctx, clips, range, time, frames);
      yield;
    }
  };
}

export async function movie(clips, range, options) {
  const {signal, onProgress, preferWebM} = options;
  const fps = range.duration > 30 ? 20 : 30;
  const dim = dimensions(clips, range.duration > 30 ? 1024 : 1600);
  const times = exportTimes(range, fps);
  return encodeVideo({...dim, fps, count: times.length, maxBytes: MAX_BYTES, signal, onProgress,
    preferWebM, frames:frameFactory(clips, range, times)});
}

export async function animation(clips, range, {signal, onProgress}) {
  if (range.duration > 12.00001) throw new Error('LONG_GIF');
  for (const [size, fps] of [[880, 10], [620, 8], [460, 5]]) {
    const times = exportTimes(range, fps);
    const {width, height} = dimensions(clips, size);
    const ctx = canvas(width, height).getContext('2d', {willReadFrequently:true, alpha:false});
    const gif = GIFEncoder();
    let i = 0;
    const produce = frameFactory(clips, range, times);
    for await (const _ of produce(ctx, signal)) {
      const {data} = ctx.getImageData(0, 0, width, height);
      const palette = quantize(data, 256);
      const delay = (Math.round((i+1)*100/fps) - Math.round(i*100/fps)) * 10;
      gif.writeFrame(applyPalette(data, palette), width, height, {palette, delay});
      onProgress(++i / times.length);
      await breathe();
      if (gif.bytesView().length > MAX_BYTES) break;
    }
    signal.throwIfAborted();
    gif.finish();
    if (i === times.length && gif.bytesView().length <= MAX_BYTES) {
      return {blob:new Blob([gif.bytesView()], {type:'image/gif'}), ext:'gif', width, height, fps};
    }
  }
  throw new Error('SIZE');
}

export async function storyboard(clips, range, {signal, onProgress}) {
  const times = stripTimes(range);
  for (const cell of [680, 460, 320]) {
    const ph = Math.round(cell * heightRatio(clips));
    const gap = Math.round(cell * .034);
    const labelH = Math.round(cell * .132);
    const width = 3*cell + 4*gap;
    const height = 2*ph + 2*labelH + 2*gap;
    const surface = canvas(width, height);
    const ctx = surface.getContext('2d', {alpha:false});
    rect(ctx, 0, 0, width, height, ink);
    let col = 0;
    for await (const {time, frames} of pairs(clips, times, signal)) {
      const x = gap + col * (cell + gap);
      clips.forEach((c,i) => {
        const y = (labelH + ph + gap)*i;
        rect(ctx, x, y+labelH, cell, ph, '#0b0c10');
        fit(ctx, frames[i], x, y+labelH, cell, ph);
        if (col === 0) tag(ctx, i, c.label, x, y+labelH/2, cell*.64, cell*.046);
        text(ctx, signed(time,3), x+cell, y+labelH/2, cell*.045,
          time === 0 ? colors[1] : 'white', cell * .34, 'right', true);
      });
      onProgress(++col / times.length);
    }
    const blob = await png(surface);
    if (blob.size <= MAX_BYTES) return {blob, ext:'png', width, height};
  }
  throw new Error('SIZE');
}
