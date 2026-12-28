import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = p => readFile(p, 'utf8');
const mpl = await read('node_modules/mediabunny/LICENSE');
export const legal = await read('LICENSE') + '\n\nMediabunny 1.66.8 (c) Vanilagy, MPL-2.0.\n' +
  'Unmodified source (including src/): https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz\n' + mpl;

export async function assemble(target, output, notices) {
  const entry = target + '/main.js';
  const result = await build({entryPoints: [entry], bundle: true, write: false, target: 'es2022',
    platform: 'browser', format: 'iife', minify: true, legalComments: 'inline', charset: 'utf8'});
  const css = await read(target + '/style.css');
  const source = await read(target + '/template.html');
  const page = source.replace('<!--STYLE-->', () => '<style>' + css + '</style>')
    .replace('<!--SCRIPT-->', () => '<script>' + result.outputFiles[0].text + '</script>')
    .replace('<!--LICENSES-->', () => notices.replaceAll('&', '&amp;').replaceAll('<', '&lt;'));
  await writeFile(output, page);
  console.log(output, Buffer.byteLength(page), 'bytes');
}

const gifLicense = await read('node_modules/gifenc/LICENSE.md');
await assemble('paircue', 'index.html', legal + '\n\ngifenc 1.0.3\n' + gifLicense);
