import test from 'node:test';
import assert from 'node:assert/strict';
import { clock, localTime, markdown, signed, samples, stripTimes, windowFor, safeLabel, exportTimes } from '../paircue/time.js';
import { targetRate } from '../shared/video.js';

const a = {cue:1.3, duration:5, label:'Before'};
const b = {cue:2.8, duration:4, label:'After'};
test('preserve the offset and restrict the time window to both sources', () => {
  const r = windowFor([a,b], 4, 4);
  assert.equal(r.start,-1.3);
  assert.ok(Math.abs(r.end - 1.2) < 1e-9);
  for (const d of samples(r, 30)) {
    assert.ok(localTime(a,d) >= 0 && localTime(b,d) < 4);
    assert.ok(Math.abs(localTime(b,d)-localTime(a,d)-1.5)<1e-8);
  }
  assert.ok(localTime(b,r.end) < b.duration);
});
test('no duplicates in a one-sided strip, with zero when both sides exist', () => {
  assert.deepEqual(stripTimes({start:-1,end:2}),[-1,0,1.999]);
  for (const r of [{start:0,end:1},{start:-.1,end:0}]) {
    const [x,y,z] = stripTimes(r);
    assert.ok(x<y && y<z && z<r.end);
  }
});
test('never sample outside the interval for non-frame-aligned marks', () => {
  for (let i = 1; i < 260; i++) {
    const r = windowFor([a,b],i / 211,i/177);
    for (const fps of [8,10,24,30,60]) {
      const t = samples(r, fps);
      assert.ok(t[0] >= r.start && t.at(-1) < r.end);
      assert.ok(Math.abs(t.length/fps - r.duration) < 1/fps + 1e-9);
    }
  }
});
test('reject invalid windows', () => {
  assert.throws(() => windowFor([a,{...b,cue:4}],1,2));
  assert.throws(() => windowFor([a,b],-1,2));
  assert.throws(() => samples({start:0,duration:61},30));
  assert.throws(() => samples({start:0,duration:NaN},30));
});
test('reject one-frame or missed-cue animation windows', () => {
  assert.throws(() => exportTimes({start:-.05,end:.05,duration:.1},10),/SHORT/);
  assert.throws(() => exportTimes({start:-.01,end:.01,duration:.02},30),/SHORT/);
  assert.throws(() => exportTimes({start:-.15,end:.01,duration:.16},10),/SHORT/);
  assert.deepEqual(exportTimes({start:-.1,end:.1,duration:.2},10),[-.1,0]);
});
test('clock carry, zero, safe Markdown', () => {
  assert.equal(clock(59.9997),'01:00.000');
  assert.equal(signed(-.0001,3),'0.000s');
  const label = safeLabel('  @who\n<x> | **Test** ', 'A');
  const notes = markdown([{...a,label},b],windowFor([a,b],1,1),false);
  assert.ok(!notes.includes('@who') && !notes.includes('<x>') && !notes.includes('**Test**'));
  assert.match(notes,/00:02.800/);
});
test('cap video rate using decimal bytes', () => {
  assert.ok(targetRate(1920,1080,30,60,9_500_000)*60/8 < 9_500_000);
  assert.equal(targetRate(1080,1920,30,8),12_000_000);
});
