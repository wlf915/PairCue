import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
const work = resolve('tests/output');
await mkdir(work, {recursive:true});
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({viewport:{width:1440,height:940},locale:'zh-CN'});
  page.on('pageerror',e=>console.error('PAGE', e.stack));
  page.on('console',m=>{if(m.type() !== 'info') console.log(m.type(),m.text().slice(0,500));});
  await page.goto(pathToFileURL(resolve('index.html')).href);
  console.log('loaded',await page.title());
  await page.screenshot({path:work+'/web.png',fullPage:true});
  await page.locator('#lang').click();
  await page.screenshot({path:work+'/web-en.png',fullPage:true});
  for (const kind of ['video','png','gif']) {
    await page.locator('#'+kind).click();
    await page.locator('#modal').locator('progress').waitFor({state:'detached',timeout:60000});
    console.log(kind, await page.locator('#modal').innerText());
    await page.screenshot({path:work+'/'+kind+'.png'});
    const btn = page.locator('#modal .primary');
    if (await btn.count()) {
      const download = page.waitForEvent('download');
      await btn.click();
      const d=await download;
      await d.saveAs(work+'/'+d.suggestedFilename());
    }
    await page.locator('#close').click();
  }
  await page.setViewportSize({width:390,height:820});
  await page.screenshot({path:work+'/mobile.png',fullPage:true});
} finally {await browser.close();}
