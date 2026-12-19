import { mkdir, writeFile } from 'node:fs/promises';
import { Resvg } from '@resvg/resvg-js';
import { resolve } from 'node:path';

// Original H monogram, a tiny seesaw and the existing mango/lilac/plum palette.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="#1B1235"/><text x="256" y="310" text-anchor="middle" font-family="Bricolage Grotesque" font-size="320" font-weight="800" fill="#F4EFFF">H</text><path d="m130 382 252-24" stroke="#FFB020" stroke-width="20" stroke-linecap="round"/><path d="m256 370-26 52h52z" fill="#C2AAFF"/><circle cx="377" cy="130" r="25" fill="#0FBFA8"/></svg>`;
await mkdir('public/icons', { recursive: true });
await writeFile('public/icons/hisaab.svg', svg);
for (const size of [180, 192, 512]) {
  const image = new Resvg(svg, {
    fitTo: { mode: 'width', value: size },
    font: {
      fontFiles: [resolve('public/fonts/bricolage-grotesque-variable.ttf')],
      loadSystemFonts: false,
    },
  })
    .render()
    .asPng();
  await writeFile(`public/icons/hisaab-${size}.png`, image);
}
console.log('Generated Hisaab icons: SVG, 180, 192, 512px');
