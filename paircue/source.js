import { Input, BlobSource, MP4, QTFF, WEBM, MATROSKA, CanvasSink } from 'mediabunny';
import { canvas } from '../shared/video.js';
import { localTime } from './time.js';
import './demo.js';

export function demo(side) {
  const mark = side ? 2.5 : 1.5;
  const duration = side ? 6.5 : 5.5;
  const frame = canvas(960, 540);
  function draw(t) {
    const ctx = frame.getContext('2d');
    ctx.save();
    window.PairDemo.draw(ctx, side, t - mark);
    ctx.restore();
    return frame;
  }
  return {
    demo: true, name: 'Demo ' + 'AB'[side], duration, cue: mark,
    width: 960, height: 540, dispose() {},
    at: async t => draw(t),
    async *sequence(times) {
      for (const t of times) yield draw(t);
    },
  };
}

// Keep the original File in a random-access BlobSource, never materialize its entire contents.
export async function openClip(file) {
  const input = new Input({source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA]});
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !await track.canDecode()) throw new Error('UNSUPPORTED');
    const [first, end, width, height] = await Promise.all([track.getFirstTimestamp(),
      track.computeDuration(), track.getDisplayWidth(), track.getDisplayHeight()]);
    const origin = Math.max(0, first);
    const duration = end - origin;
    if (!Number.isFinite(duration) || duration < 0.02 || !(width > 0 && height > 0)) {
      throw new Error('UNSUPPORTED');
    }
    const scale = Math.min(1, 1600 / width, 1440 / height);
    const opts = {width: Math.max(1, Math.round(width * scale)), poolSize: 2};
    const seek = new CanvasSink(track, opts);
    const at = async t => {
      const result = await seek.getCanvas(origin + t + 1e-7);
      if (!result) throw new Error('DECODE');
      return result.canvas;
    };
    await at(0);
    return {
      demo:false, name:file.name, width, height, duration, cue:0, at,
      dispose: () => input.dispose(),
      async *sequence(times) {
        const sink = new CanvasSink(track, opts);
        for await (const sample of sink.canvasesAtTimestamps(times.map(t => origin + t + 1e-7))) {
          if (!sample) throw new Error('DECODE');
          yield sample.canvas;
        }
      },
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

export async function* pairs(clips, times, signal) {
  const iterators = clips.map(c => c.sequence(times.map(t => localTime(c, t))));
  try {
    for (const time of times) {
      signal.throwIfAborted();
      const [a, b] = await Promise.all(iterators.map(it => it.next()));
      if (!a.value || !b.value) throw new Error('DECODE');
      yield {time, frames:[a.value, b.value]};
    }
  } finally {
    await Promise.allSettled(iterators.map(it => it.return()));
  }
}

export function fit(ctx, image, x, y, w, h) {
  const scale = Math.min(w / image.width, h / image.height);
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  ctx.drawImage(image, Math.round(x + (w - width) / 2), Math.round(y + (h - height) / 2), width, height);
}
