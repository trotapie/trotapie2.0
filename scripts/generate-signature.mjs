import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const output = 'public/signature';
await mkdir(output, { recursive: true });
// Original de Drive: https://drive.google.com/file/d/1s9KyjXMRfQ3CEATCsR4iLs2D6rb1EmPN/view
const qr = await sharp('public/brand/qr.svg').resize(600).png().toBuffer();
await writeFile(`${output}/qr.png`, qr);
await sharp(qr).extract({left:57,top:29,width:486,height:450}).resize(130,120).png().toFile(`${output}/qr-compact.png`);

// Gmail no admite SVG de manera fiable. Crear ambas versiones desde la misma fuente.
async function icon(name, svg) {
  await writeFile(`${output}/${name}.svg`, svg);
  await sharp(Buffer.from(svg), {density:216}).png().toFile(`${output}/${name}.png`);
}

const contacts = {
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4" ry="10"/><path d="M2 12h20M4 6h16M4 18h16"/>',
  mail: '<path d="M3 5h18v14H3zm0 0 9 8 9-8"/>',
  whatsapp: '<path d="M21 11.5a9 9 0 0 1-13.4 7.8L3 21l1.6-4.8A9 9 0 1 1 21 11.5Z"/><path d="m8 7 2 3-1 1c1 2 2 3 4 4l1-1 3 2c-1 3-4 2-7-1s-5-7-2-8Z"/>',
};
for(const [name, paths] of Object.entries(contacts)){
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#006b4f" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
  await icon(name,svg);
  await icon(`${name}-gold`,svg.replace('#006b4f','#ffda79'));
}
for (const file of await readdir('public/social')) {
  if (!file.endsWith('.svg')) continue;
  const source = await readFile(`public/social/${file}`, 'utf8');
  for (const [prefix,fill,stroke,color] of [
    ['','#fff','#e6e4dc','#111'],['mint-','#eaf3ed','#eaf3ed','#004734'],
    ['night-','#003728','#f5cc68','#fff'],['line-','#fff','#aed0c0','#004734'],
  ]) {
    const glyph=source.replaceAll('fill="#fff"',`fill="${fill}"`).replaceAll('currentColor',color);
    await icon(prefix+file.slice(0,-4),`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="19.5" fill="${fill}" stroke="${stroke}"/>
      <g transform="translate(8 8)">${glyph}</g>
    </svg>`);
  }
}
