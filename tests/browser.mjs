// Use local synthetic files with distinct frame rates, geometry and event times.
// No network fixtures, sign-in, or customer recordings are needed.
import {chromium} from 'playwright';
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {readFile,writeFile,mkdir,stat} from 'node:fs/promises';
import assert from 'node:assert/strict';

const work = resolve('tests/output');
await mkdir(work,{recursive:true});
const browser = await chromium.launch(process.env.BROWSER_CHANNEL ? {channel:process.env.BROWSER_CHANNEL} : {});
const errors = [], network = [];
const context = await browser.newContext({locale:'en-US', viewport:{width:1280,height:850}});
context.on('request', req => { if (/^https?:/.test(req.url())) network.push(req.url()); });
await context.setOffline(true);

async function fixtures() {
  const bundle = (await build({entryPoints:['shared/video.js'], write:false, bundle:true, format:'iife',
    globalName:'tools',platform:'browser',minify:true})).outputFiles[0].text;
  const file=work+'/fixture.html';
  await writeFile(file,'<!doctype html><script>'+bundle+'</script>');
  const tab = await context.newPage();
  await tab.goto(pathToFileURL(file).href);
  const inputs = [];
  for (const [name,w,h,fps,cue,seconds,webm] of [
    ['take-A',480,270,15,1,5,false],['take-B',216,384,24,2,4,true]]) {
    const info = await tab.evaluate(async ([w,h,fps,cue,seconds,webm]) => {
      const video=await tools.encodeVideo({width:w,height:h,fps,count:fps*seconds,
        signal:new AbortController().signal,preferWebM:webm,onProgress:()=>{},
        async *frames(ctx) {
          for(let n=0;n<fps*seconds;n++) {
            ctx.fillStyle=n<cue*fps?'#e31731':'#14df50';
            ctx.fillRect(0,0,w,h);
            ctx.fillStyle='#fff';ctx.font='24px monospace';ctx.fillText(String(n),16,30);
            ctx.fillRect((n*5)%w,h*.74,10,30);
            yield;
          }
        }});
      const b64=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(f.result.split(',')[1]);f.readAsDataURL(video.blob);});
      return {b64,ext:video.ext,codec:video.codec};
    },[w,h,fps,cue,seconds,webm]);
    const full=work+'/'+name+'.'+info.ext;
    await writeFile(full,Buffer.from(info.b64,'base64'));
    console.log('Fixture',name,info.codec,w,h,fps,cue);
    inputs.push(full);
  }
  await tab.close();
  return inputs;
}

function testPage(tab) {
  tab.on('pageerror',e=>errors.push(e.stack));
  tab.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,300));});
  tab.setDefaultTimeout(15_000);
}
async function pixels(page) {
  return page.locator('.screen canvas').evaluateAll(els=>
    els.map(c=>[...c.getContext('2d').getImageData(480,270,1,1).data].slice(0,3)));
}
async function waitColor(page, green) {
  await page.waitForFunction(g=>[...document.querySelectorAll('.screen canvas')].every(c=>{
    const [r,v]=c.getContext('2d').getImageData(480,270,1,1).data;
    return g ? v>170 && r<80 : r>170 && v<80;
  }),green);
}
async function setNumber(input,n) {
  await input.fill(String(n));await input.press('Enter');
}
async function exported(tab,kind,stem) {
  await tab.locator('#'+kind).click();
  await tab.locator('#modal progress').waitFor({state:'detached',timeout:90000});
  const desc=await tab.locator('#modal').innerText();
  const btn=tab.locator('#modal .primary');
  assert.equal(await btn.count(),1,desc);
  if(kind==='video') {
    await tab.waitForFunction(()=>document.querySelector('#body video')?.readyState >= 2);
    const meta=await tab.locator('#body video').evaluate(v=>[v.duration,v.videoWidth,v.videoHeight]);
    assert.ok(meta[0]>0 && meta[1]>0 && meta[2]>0);
    console.log('Video output',meta);
  }
  const download=tab.waitForEvent('download');
  await btn.click();
  const d=await download;
  const name=work+'/'+stem+'.'+d.suggestedFilename().split('.').pop();
  await d.saveAs(name);
  const size=(await stat(name)).size;
  assert.ok(size > 2000 && size <= 9_500_000);
  console.log(stem,size,desc.replace(/\s+/g,' '));
  return name;
}

try {
  const inputs=await fixtures();
  const page=await context.newPage();
  testPage(page);
  await page.goto(pathToFileURL(resolve('index.html')).href);
  await page.waitForSelector('#play:enabled');
  assert.equal((await page.title()).includes('PairCue'),true);
  await page.locator('#jump').click();
  assert.equal(await page.locator('#offset').innerText(),'0.000s');
  await page.locator('#play').click();
  await page.waitForFunction(()=>document.querySelector('#offset').value.startsWith('+0.'));
  await page.locator('#play').click();
  await page.locator('#guide').click();
  await page.keyboard.press('Escape');
  const thumb = page.locator('.anchor').first();
  const box = await thumb.boundingBox();
  await page.mouse.click(box.x + box.width * .41, box.y + box.height/2);
  await page.keyboard.press('Space');
  await page.waitForFunction(()=>document.querySelector('#play').title.includes('Pause'));
  await page.keyboard.press('Space');
  await page.keyboard.press('0');
  assert.equal(await page.locator('#offset').innerText(),'0.000s');
  await page.locator('#reset').click();
  for(const type of ['video','png','gif']) {
    const name=await exported(page,type,'demo-'+type);
    if (type==='png') assert.equal((await readFile(name)).toString('ascii',1,4),'PNG');
    if (type==='gif') assert.equal((await readFile(name)).toString('ascii',0,6),'GIF89a');
    await page.locator('#close').click();
  }
  await page.locator('#gif').click();
  await page.locator('#modal-actions button').first().click();
  await page.locator('#modal').waitFor({state:'hidden'});
  await page.locator('#files').setInputFiles([inputs[0]]);
  await page.waitForFunction(()=>document.querySelector('#mode').textContent==='1 of 2');
  assert.ok(await page.locator('#video').isDisabled());
  await page.locator('#files').setInputFiles([inputs[1]]);
  await page.waitForFunction(()=>document.querySelector('#mode').textContent==='Local files');
  await waitColor(page,false);
  await setNumber(page.locator('.stamp').nth(0),1);
  await setNumber(page.locator('.stamp').nth(1),2);
  await waitColor(page,true);
  console.log('Both clips at cue',await pixels(page));
  await page.locator('#swap').click();
  assert.equal(await page.locator('.stamp').first().inputValue(),'2.000');
  assert.equal(await page.locator('.label').first().inputValue(),'Before');
  await page.locator('#swap').click();
  assert.equal(await page.locator('.stamp').first().inputValue(),'1.000');
  await page.locator('.less').first().click();
  assert.equal(await page.locator('.stamp').first().inputValue(),'0.960');
  await page.locator('.more').first().click();
  await setNumber(page.locator('#before'),3);
  await setNumber(page.locator('#after'),4);
  assert.equal(await page.locator('#duration').innerText(),'3.00s');
  await page.locator('#timeline').evaluate(el=>{el.value='-0.25';el.dispatchEvent(new Event('input'));});
  await waitColor(page,false);
  await page.locator('#jump').click();
  await waitColor(page,true);
  await page.locator('#play').click();
  await page.waitForFunction(()=>document.querySelector('#offset').value.startsWith('+0.'));
  await page.locator('#play').click();
  await page.locator('.label').first().fill('Sample <1> 测试');
  await page.locator('#jump').click();
  await exported(page,'video','aligned');
  const checks=await page.locator('#body video').evaluate(async v=>{
    const samples=[];
    const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    for(const t of [.4,.94,1.06,1.7,2.6]) {
      await new Promise(ok=>{v.onseeked=ok;v.currentTime=t;});
      ctx.drawImage(v,0,0);
      samples.push([.25,.75].map(f=>[...ctx.getImageData(c.width*f,c.height*.5,1,1).data].slice(0,3)));
    }
    return {duration:v.duration,samples};
  });
  console.log('Decoded checks',JSON.stringify(checks));
  assert.ok(Math.abs(checks.duration-3)<.04);
  for(const [i,pair] of checks.samples.entries()) {
    assert.ok(pair.every(([r,g])=>i<2?r>155&&g<90:g>155&&r<90));
  }
  await page.locator('#close').click();
  for (const kind of ['png','gif']) {
    const downloaded=await exported(page,kind,'aligned-'+kind);
    await page.locator('#body img').evaluate(img=>img.decode());
    if (kind === 'png') {
      const rows = await page.locator('#body img').evaluate(img => {
        const el=document.createElement('canvas');
        el.width=img.naturalWidth;el.height=img.naturalHeight;
        const c=el.getContext('2d');c.drawImage(img,0,0);
        return [.28,.78].map(y => [1/6,.5,5/6].map(x => {
          const [r,g] = c.getImageData(x*el.width,y*el.height,1,1).data;
          return g>r;
        }));
      });
      assert.deepEqual(rows,[[false,true,true],[false,true,true]]);
    } else {
      const count=await page.evaluate(async bytes => {
        if(!window.ImageDecoder) return null;
        const decoder=new ImageDecoder({type:'image/gif',data:bytes});
        await decoder.tracks.ready;
        const n=decoder.tracks.selectedTrack.frameCount;
        decoder.close(); return n;
      },new Uint8Array(await readFile(downloaded)));
      if(count!==null) assert.equal(count,30);
    }
    await page.locator('#close').click();
  }
  await page.locator('#files').setInputFiles(
    {name:'broken.mp4',mimeType:'video/mp4',buffer:Buffer.from('broken')});
  await page.locator('#notice').waitFor({state:'visible'});
  assert.ok((await page.locator('#notice').innerText()).includes('unchanged'));
  await page.locator('#jump').click();
  await waitColor(page,true);
  await page.locator('#reset').click();
  await page.locator('#lang').click();
  await page.locator('#guide').click();
  assert.match(await page.locator('#modal').innerText(), /单点对齐/);
  await page.keyboard.press('Escape');
  for(const width of [320,390,640,768,1024,1440]) {
    await page.setViewportSize({width,height:880});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth), 'layout '+width);
  }
  assert.deepEqual(network,[]);
  assert.deepEqual(errors,[]);
  console.log('PASS',browser.version(),'offline, no uncaught errors');
} finally {
  if(errors.length) console.error(errors);
  await browser.close();
}
