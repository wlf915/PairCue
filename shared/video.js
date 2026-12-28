import { BufferTarget, CanvasSource, Mp4OutputFormat, WebMOutputFormat, Output,
  Quality, canEncodeVideo } from 'mediabunny';

export function canvas(width, height) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  return el;
}

export function png(el) {
  return new Promise((resolve, reject) => el.toBlob(
    b => b ? resolve(b) : reject(new Error('PNG')), 'image/png'));
}

export function save(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// Yield to pointer events even when a software encoder resolves within a microtask.
export const breathe = () => new Promise(resolve => setTimeout(resolve, 0));

export function targetRate(w, h, fps, seconds, maxBytes = Infinity) {
  return Math.floor(Math.min(12_000_000, w * h * fps * 0.21, 0.82 * maxBytes * 8 / seconds));
}

async function encode({width, height, fps, count, frames, signal, onProgress}, codec, rate) {
  const buffer = new BufferTarget();
  const mp4 = codec === 'avc';
  const format = mp4 ? new Mp4OutputFormat({fastStart: 'in-memory'}) : new WebMOutputFormat();
  const video = new Output({target: buffer, format});
  const surface = canvas(width, height);
  const ctx = surface.getContext('2d', {alpha: false});
  const source = new CanvasSource(surface, {
    codec, quality: new Quality({bitrate: rate}), keyFrameInterval: 1, latencyMode: 'quality',
  });
  video.addVideoTrack(source, {frameRate: fps});
  let i = 0;
  try {
    await video.start();
    for await (const _ of frames(ctx, signal)) {
      signal.throwIfAborted();
      if (i >= count) throw new Error('Frame count mismatch');
      await source.add(i / fps, 1 / fps);
      i++;
      onProgress(i / count);
      if (i % 5 === 0) await breathe();
    }
    if (i !== count) throw new Error('Frame count mismatch');
    signal.throwIfAborted();
    await video.finalize();
    signal.throwIfAborted();
    const ext = mp4 ? 'mp4' : 'webm';
    return {blob: new Blob([buffer.buffer], {type: 'video/' + ext}), ext, width, height, fps, codec};
  } catch (error) {
    if (video.state === 'started') await video.cancel().catch(() => {});
    throw error;
  } finally {
    surface.width = surface.height = 1;
  }
}

// A factory, rather than a live stream, allows deterministic retries. Never silently
// issue a download above the chosen byte cap, even if the encoder ignores its target.
export async function encodeVideo(options) {
  const {width, height, count, fps, maxBytes = Infinity, signal, preferWebM = false} = options;
  const initialRate = Math.min(options.maxBitrate ?? Infinity, targetRate(width, height, fps, count / fps, maxBytes));
  let lastError = new Error('NO_ENCODER');
  const codecs = preferWebM ? ['vp9', 'vp8'] : ['avc', 'vp9', 'vp8'];
  for (const codec of codecs) {
    signal.throwIfAborted();
    if (!await canEncodeVideo(codec, {
      width, height, frameRate: fps, quality: new Quality({bitrate: initialRate}),
    }).catch(() => false)) continue;
    let rate = initialRate;
    for (let attempt = 0; attempt < 2; attempt++) {
      signal.throwIfAborted();
      options.onProgress(0);
      let file;
      try {
        file = await encode(options, codec, rate);
      } catch (error) {
        signal.throwIfAborted();
        if (error.message === 'DECODE') throw error;
        lastError = error;
        break;
      }
      if (file.blob.size <= maxBytes) return file;
      rate = Math.floor(rate * maxBytes / file.blob.size * 0.75);
    }
    if (rate !== initialRate) throw new Error('SIZE');
  }
  throw lastError;
}
