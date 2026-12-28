import { $, elem, action, fillRange, icon, icons, dialog, wireDialog } from '../shared/ui.js';
import { save } from '../shared/video.js';
import { demo, fit, openClip, pairs } from './source.js';
import { MAX_SECONDS, clamp, ms, clock, localTime, markdown, safeLabel, samples, signed, windowFor } from './time.js';
import { movie, animation, storyboard } from './render.js';

const language = new URL(location.href).searchParams.get('lang') || navigator.language;
document.querySelector('.offline').hidden = !['https:','http:'].includes(location.protocol);
let zh = /^zh/i.test(language);
const tr = (en, cn) => zh ? cn : en;
let clips = [demo(0),demo(1)];
let cursor = 1.15, playback = null, firstPlay = true;
let importing = false, requestedSlot = null, encoding = null, resultURL = null;
let revision = 0, drawing = false, paintAgain = false;
const ready = () => clips.every(Boolean);
const before = $('before'), after = $('after'), timeline = $('timeline');
const range = () => windowFor(clips, Number(before.value), Number(after.value));
const toast = s => {
  $('notice').textContent = s;
  $('notice').hidden = !s;
};
const cueMax = c => Math.max(0, Math.floor((c.duration - .00001) * 1000) / 1000);
const setHint = (el, hint) => { el.title = hint; el.setAttribute('aria-label', hint); };
const cards = [0,1].map(i => {
  const node = $('card').content.firstElementChild.cloneNode(true);
  $('duet').append(node);
  const find = cls => node.querySelector('.' + cls);
  find('badge').textContent = 'AB'[i];
  const label = find('label');
  label.value = i ? 'After' : 'Before';
  label.oninput = () => {
    label.style.width = clamp(17 + Array.from(label.value).reduce((s, ch) =>
      s + (ch.charCodeAt(0) > 255 ? 15 : 8.6), 0), 45, 205) + 'px';
  };
  label.oninput();
  label.onchange = () => {
    label.value = safeLabel(label.value, 'AB'[i]);
    label.oninput();
  };
  find('replace').onclick = find('empty').onclick = () => choose(i);
  const anchor = find('anchor'), stamp = find('stamp');
  anchor.oninput = () => setCue(i, anchor.valueAsNumber);
  stamp.onchange = () => setCue(i, stamp.valueAsNumber);
  stamp.onkeydown = e => { if (e.key === 'Enter') stamp.blur(); };
  find('less').onclick = () => setCue(i, clips[i].cue - .04);
  find('more').onclick = () => setCue(i, clips[i].cue + .04);
  node.ondragover = e => { e.preventDefault(); node.classList.add('drag'); };
  node.ondragleave = e => { if (!node.contains(e.relatedTarget)) node.classList.remove('drag'); };
  node.ondrop = e => {
    e.preventDefault();
    e.stopPropagation();
    node.classList.remove('drag');
    load([...e.dataTransfer.files], i);
  };
  return {node, find, label, anchor, stamp, screen:node.querySelector('canvas')};
});
icons();

function localize(target = document) {
  target.querySelectorAll('[data-z]').forEach(el => {
    el.dataset.en ??= el.textContent;
    el.textContent = tr(el.dataset.en, el.dataset.z);
  });
}

function languageUI() {
  localize();
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  document.title = 'PairCue · ' + tr('Compare two recordings', '对齐两段录屏');
  $('lang').textContent = tr('中文', 'EN');
  $('lang').lang = zh ? 'en' : 'zh';
  setHint(document.querySelector('.offline'),tr('Save the offline HTML file','下载离线版 HTML 文件'));
  setHint($('guide'),tr('Open guide','打开使用说明'));
  cards.forEach(({find, stamp, anchor, label},i) => {
    const side = 'AB'[i] + ' · ';
    setHint(find('replace'), side + tr('Replace clip', '更换视频'));
    setHint(label, side + tr('Edit export label', '修改导出标签'));
    setHint(stamp, side + tr('Cue in seconds', '标记秒数'));
    setHint(anchor, side + tr('Drag to the shared event', '拖到要对齐的时刻'));
    setHint(find('less'), side + '−0.04 s');
    setHint(find('more'), side + '+0.04 s');
  });
  setHint($('speed'), tr('Preview speed only', '只改变预览速度'));
  setHint(timeline,tr('Shared timeline', '共同时间轴'));
  setHint($('close'),tr('Close', '关闭'));
  setHint($('gif'),tr('Animated GIF, up to 12 seconds', '动图不超过 12 秒'));
  setHint($('swap'),tr('Swap videos and cue times. Keep labels in place.', '交换视频及其标记，保留两侧文字标签'));
  setHint($('png'),tr('Two rows, three moments', '两行各三个关键时刻'));
}

function cueUI() {
  cards.forEach(({find, anchor, stamp, screen},i) => {
    const clip = clips[i];
    find('empty').hidden = !!clip;
    screen.hidden = !clip;
    find('filename').textContent = clip ? (clip.demo ? tr('Sample', '示例') + ' · ' : '') +
      (clip.demo ? '' : clip.name + ' · ') + clip.duration.toFixed(2) + 's' : '';
    find('filename').title = clip ? clip.name + ' · ' + clip.width + '×' + clip.height : '';
    for (const el of [anchor,stamp,find('less'),find('more')]) el.disabled = !clip || importing;
    find('replace').disabled = find('empty').disabled = importing;
    anchor.max = stamp.max = clip ? cueMax(clip) : 0;
    anchor.value = clip?.cue ?? 0;
    stamp.value = clip ? clip.cue.toFixed(3) : '';
    fillRange(anchor);
  });
  $('reset').disabled = $('pick').disabled = importing;
  $('swap').disabled = !ready() || importing;
  $('mode').textContent = importing ? tr('Opening…','读取中…') :
    clips[0]?.demo ? tr('Demo · double click','示例 · 双击加购') :
    ready() ? tr('Local files','本地视频') : tr('1 of 2','还缺一段');
}

function timeUI() {
  const r = ready() ? range() : {start:0,end:0,duration:0};
  const ok = ready() && r.duration >= .02 && r.duration <= MAX_SECONDS + 1e-6 && !importing;
  for (const id of ['play','jump','timeline','speed','video','gif','png','copy']) $(id).disabled = !ok;
  before.disabled = after.disabled = !ready() || importing;
  const mismatched = ready() && (Number(before.value) + r.start > .0001 || Number(after.value) - r.end > .0001);
  $('limit').textContent = !ready() ? tr('Add the second clip to compare.', '请添加第二段视频。') :
    !ok && !importing ? tr('Choose a shared window between 0.02 and 60 s.', '请选择 0.02 到 60 秒的共同区间。') :
    mismatched ? tr('Trimmed to the overlap of the two recordings.', '窗口已缩短到两段视频的共同区间。') :
    tr('Cue marks set the shared zero.','两侧标记对应同一个零点。');
  cursor = clamp(cursor, r.start, r.end);
  timeline.min = r.start;
  timeline.max = r.end;
  $('zero').style.left = 'calc(7px + (100% - 14px) * ' +
    (r.duration > 0 ? -r.start / r.duration : 0) + ')';
  $('duration').textContent = r.duration.toFixed(2) + 's';
  $('from').textContent = signed(r.start);
  $('to').textContent = signed(r.end);
  playButton();
  positionUI();
}
function playButton() {
  icon($('play').firstElementChild, playback ? 'pause' : 'play');
  setHint($('play'), playback ? tr('Pause (Space)','暂停（空格）') : tr('Play (Space)','播放（空格）'));
}
function positionUI() {
  $('offset').textContent = signed(cursor,3);
  timeline.value = cursor;
  fillRange(timeline);
  cards.forEach(({find},i) => {
    find('read').textContent = clips[i] ? clock(localTime(clips[i],cursor)) : '—';
  });
}
function paint(i, image) {
  if (!image) return;
  const ctx = cards[i].screen.getContext('2d', {alpha:false});
  ctx.fillStyle = '#0c0d0e';
  ctx.fillRect(0,0,960,540);
  fit(ctx, image, 0,0,960,540);
}

// Coalesce slider movement while a decoder is busy. Discard late frames after replacements.
async function repaint() {
  revision++;
  paintAgain = true;
  if (drawing) return;
  drawing = true;
  while (paintAgain) {
    paintAgain = false;
    const ticket = revision;
    try {
      const images = await Promise.all(clips.map(c => c?.at(c && localTime(c,cursor))));
      if (ticket === revision) images.forEach((img,i) => paint(i,img));
    } catch {
      if (ticket === revision) toast(tr('Could not decode this moment. Try a different clip.', '当前时刻解码失败，请尝试更换视频。'));
    }
  }
  drawing = false;
}
function stop() {
  playback?.abort();
  playback = null;
  playButton();
}
function seek(at) {
  if (!ready()) return;
  stop();
  firstPlay = false;
  const r = range();
  cursor = clamp(at, r.start, r.end);
  positionUI();
  repaint();
}
function setCue(i, n) {
  if (!clips[i] || importing) return;
  stop();
  const c = clips[i];
  if (Number.isFinite(n)) c.cue = clamp(ms(n), 0, cueMax(c));
  cursor = 0;
  firstPlay = true;
  cueUI();
  timeUI();
  repaint();
}
function setSpan() {
  stop();
  for (const el of [before, after]) {
    el.value = clamp(ms(Number(el.value) || 0),0,MAX_SECONDS);
  }
  firstPlay = true;
  timeUI();
  repaint();
}
before.onchange = after.onchange = setSpan;
for (const el of [before, after]) el.onkeydown = e => { if (e.key === 'Enter') el.blur(); };

async function toggle() {
  if (playback) { stop(); return; }
  if ($('play').disabled) return;
  revision++;
  paintAgain = false;
  const work = playback = new AbortController();
  playButton();
  const {start,end} = range();
  const from = firstPlay || cursor >= end - .035 ? start : cursor;
  firstPlay = false;
  const speed = Number($('speed').value);
  const times = samples({start:from,duration:end-from}, 30);
  let began = 0;
  try {
    for await (const {time, frames} of pairs(clips,times,work.signal)) {
      if (!began) began = performance.now();
      const due = began + 1000 * (time - from) / speed;
      if (performance.now() < due) await new Promise(resolve => setTimeout(resolve, due - performance.now()));
      work.signal.throwIfAborted();
      cursor = time;
      frames.forEach((f,i) => paint(i,f));
      positionUI();
    }
    if (work === playback) {
      cursor = end;
      positionUI();
      repaint();
    }
  } catch {
    if (!work.signal.aborted) toast(tr('Playback failed. Try a browser-supported codec.', '播放出错，请使用浏览器支持的编码。'));
  } finally {
    if (work === playback) stop();
  }
}
$('play').onclick = toggle;
$('speed').onchange = () => { if (playback) {stop(); toggle();} };
timeline.oninput = () => seek(timeline.valueAsNumber);
$('jump').onclick = () => seek(0);

function choose(side) {
  stop();
  requestedSlot = side;
  $('files').multiple = side == null;
  $('files').value = '';
  $('files').click();
}
$('pick').onclick = () => choose(null);
$('swap').onclick = () => {
  if (importing || !ready()) return;
  stop();
  clips = [clips[1],clips[0]];
  cueUI();
  timeUI();
  repaint();
  toast(tr('Clips and cues swapped. Check the two labels before sharing.',
    '已交换视频与对应标记。文字标签保留在原位，请在分享前确认。'));
};
$('files').onchange = () => load([...$('files').files],requestedSlot);
function replace(next) {
  stop();
  revision++;
  for (const c of clips) if (c && !next.includes(c)) c.dispose();
  clips = next;
  cursor = clips[0]?.demo ? 1.15 : 0;
  firstPlay = true;
  toast('');
  cueUI();
  timeUI();
  repaint();
}
$('reset').onclick = () => {
  before.value = '1.0'; after.value = '2.0';
  $('speed').value = '1';
  cards.forEach(({label},i) => {label.value = i ? 'After' : 'Before'; label.oninput();});
  replace([demo(0),demo(1)]);
};
async function load(files, slot) {
  if (!files.length || importing || $('modal').open) return;
  if (files.length > 2) {toast(tr('Choose at most two videos.','每次最多选择两段视频。'));return;}
  importing = true;
  stop();
  cueUI();
  timeUI();
  toast('');
  const opened = await Promise.allSettled(files.map(openClip));
  importing = false;
  if (opened.some(o => o.status === 'rejected')) {
    opened.forEach(r => r.value?.dispose());
    toast(tr('Unable to open this file. Try an H.264 MP4 or VP9 WebM in desktop Chrome. Your previous pair is unchanged.',
      '无法读取所选文件。请在桌面 Chrome 尝试 H.264 MP4 或 VP9 WebM。原先的视频未变。'));
    cueUI();
    timeUI();
    return;
  }
  const next = clips.some(c => c?.demo) ? [null,null] : [...clips];
  if (files.length === 2) replace(opened.map(r=>r.value));
  else {
    next[slot ?? (next[0] && !next[1] ? 1 : 0)] = opened[0].value;
    replace(next);
  }
}
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => {e.preventDefault(); load([...e.dataTransfer.files], null);});
window.addEventListener('keydown', e => {
  if ($('modal').open || importing || e.altKey || e.ctrlKey || e.metaKey ||
      e.target.closest('input:not([type=range]),select,textarea,[contenteditable]')) return;
  if (e.code === 'Space' && !(e.target.matches('button') && e.target.matches(':focus-visible'))) {
    e.preventDefault(); if (!e.repeat) toggle();
  } else if (e.key === '0') seek(0);
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    const step = e.key === 'ArrowLeft' ? -.04 : .04;
    const index = cards.findIndex(card => card.anchor === e.target);
    if (index >= 0 && clips[index]) setCue(index, clips[index].cue + step);
    else seek(cursor + step);
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
$('lang').onclick = () => { zh = !zh; languageUI(); cueUI(); timeUI(); toast(''); };
function details(template, title) {
  stop();
  const block = $(template).content.cloneNode(true);
  localize(block);
  dialog(title, [block]);
}
$('guide').onclick = () => details('help', tr('Using PairCue','如何使用 PairCue'));
$('license').onclick = () => details('notices',tr('Open-source licenses','开源许可'));
const named = () => clips.map((c,i) => ({...c,label:safeLabel(cards[i].label.value,'AB'[i])}));
$('copy').onclick = async () => {
  const text = markdown(named(),range(),zh);
  try {
    await navigator.clipboard.writeText(text);
    toast(tr('Copied Markdown with both cue times. Attach your export separately.', '已复制含两侧标记的 Markdown 说明。附件需另外添加。'));
  } catch {
    const area = elem('textarea');
    area.value = text;
    area.readOnly = true;
    dialog(tr('Copy Markdown','复制 Markdown'),[area]);
    area.select();
  }
};
wireDialog(() => {
  encoding?.abort();
  encoding = null;
  if (resultURL) URL.revokeObjectURL(resultURL);
  resultURL = null;
});
async function run(kind, preferWebM = false) {
  stop();
  toast('');
  const work = encoding = new AbortController();
  const info = elem('p'), progress = elem('progress');
  const onProgress = p => {
    progress.value = p;
    info.textContent = tr('Rendering locally · ','正在本机生成 · ') + Math.floor(p * 100) + '%';
  };
  const close = () => $('modal').close();
  onProgress(0);
  dialog(tr('Preparing comparison','生成对比文件'), [info, progress], [action(tr('Cancel','取消'), close)]);
  try {
    const render = {video:movie,png:storyboard,gif:animation}[kind];
    const file = await render(named(),range(),{signal:work.signal,onProgress,preferWebM});
    if (work.signal.aborted || !$('modal').open) return;
    const media = elem(kind === 'video' ? 'video':'img');
    media.src = resultURL = URL.createObjectURL(file.blob);
    if (kind === 'video') { media.controls = true; media.muted = true; media.playsInline = true; media.loop = true; }
    const format = file.ext.toUpperCase() + (file.codec ? ' · ' + (file.codec === 'avc' ? 'H.264' : file.codec.toUpperCase()) : '');
    const detail = elem('p', format + ' · ' + file.width + ' × ' + file.height +
      (file.fps ? ' · ' + file.fps + ' fps' : '') + ' · ' + (file.blob.size/1e6).toFixed(2) + ' MB');
    const download = action(tr('Download ','下载 ') + file.ext.toUpperCase(), () =>
      save(file.blob, 'paircue-' + (kind==='png'?'strip':'comparison') + '.' + file.ext),true);
    dialog(tr('Ready to share','导出预览'), [media, detail], [action(tr('Done','完成'), close), download]);
  } catch (error) {
    if (work.signal.aborted) return;
    const messages = {
      SHORT:tr('The selection would contain fewer than two frames or miss the cue. Extend the window or save a PNG strip.',
        '所选区间不足两帧，或会漏掉零点。请扩大区间，或改存六格图。'),
      LONG_GIF:tr('GIF supports up to 12 seconds. Shorten the window or export a video.', 'GIF 最长 12 秒，请缩短时间或改用视频。'),
      SIZE:tr('Still larger than 9.5 MB. Shorten the interval and try again.', '多次压缩后仍超过 9.5 MB，请缩短时间再试。'),
      NO_ENCODER:tr('No supported video encoder. Try desktop Chrome or export PNG or GIF.', '没有可用的视频编码器，请尝试桌面 Chrome 或导出 PNG、GIF。'),
      DECODE:tr('A frame could not be read. Try a shorter section or convert your source.', '画面解码失败，请缩小区间或更换源文件。'),
    };
    const message = messages[error.message] || tr('Could not render. Try another format or a shorter clip.','生成失败，请尝试更短的片段或更换格式。');
    dialog(tr('Export incomplete','未能导出'),[elem('p',message)],[action(tr('Back','返回'),close)]);
  }
}
for (const kind of ['video','png','gif']) $(kind).onclick = () => run(kind);
languageUI();
cueUI();
timeUI();
repaint();
