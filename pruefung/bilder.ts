/**
 * Bilder für die Vorlage (deviceScaleFactor 2) nach bilder/: `npm run bilder`
 * Titel, Spiel mit Aufprall, Ende, Musterszene, Vorher/Nachher. Kontaktbogen kommt aus `npm run pruefung`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { bis, oeffnen, schritte, spielStarten } from './browser';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const ziel = join(wurzel, 'bilder');
mkdirSync(ziel, { recursive: true });

const server = await createServer({ root: wurzel, logLevel: 'error', server: { port: 5192, strictPort: false } });
await server.listen();
const basis = server.resolvedUrls?.local[0] ?? 'http://localhost:5192/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
const fehler: string[] = [];
page.on('pageerror', (e) => fehler.push(e.message));
const seed = process.env.SEED ?? '1';
const q = `?spiel=stapeln&standbild&seed=${seed}&leer&auto=demo`;

await oeffnen(page, basis, q);
await schritte(page, 30);
await page.screenshot({ path: join(ziel, 'stapeln-titel.png') });

await spielStarten(page);
// Aufprall mit „perfekt“ ab dem 5. Block suchen: Punkte springen um 2
const aufprallAb = Number(process.env.AUFPRALL ?? 5);
let vorher = 0;
await bis(
  page,
  (i) => {
    const p = (i as unknown as { punkte: number }).punkte;
    const treffer = p - vorher === 2 && (i?.fortschritt?.[0] ?? 0) >= aufprallAb;
    vorher = p;
    return treffer;
  },
  6000,
  1,
);
await schritte(page, Number(process.env.NACH ?? 4));
const spielPng = await page.screenshot({ path: join(ziel, 'stapeln-spiel.png') });

await bis(page, (i) => i?.phase === 'ende', 6000, 10);
await schritte(page, 150);
await page.screenshot({ path: join(ziel, 'stapeln-ende.png') });

await oeffnen(page, basis, '?muster&standbild&seed=1');
await schritte(page, Number(process.env.MUSTER ?? 48));
await page.screenshot({ path: join(ziel, 'musterszene.png') });

// Vorher/Nachher: altes Bild links, neues rechts, gleiche Höhe
const alt = join(wurzel, 'bilder', 'vorher', 'game10-spiel.png');
if (existsSync(alt)) {
  const v = await browser.newPage({ viewport: { width: 1400, height: 500 }, deviceScaleFactor: 1 });
  await v.setContent(`<html><body style="margin:0;background:#0E1020;color:#F2F4FF;font:bold 22px sans-serif">
    <div style="display:inline-flex;gap:24px;padding:24px;align-items:flex-start">
      <figure style="margin:0"><img id="a" style="height:360px;display:block;background:#fff" src="data:image/png;base64,${readFileSync(alt).toString('base64')}"><figcaption style="padding-top:8px">vorher (game10, 2020)</figcaption></figure>
      <figure style="margin:0"><img id="b" style="height:360px;width:640px;display:block" src="data:image/png;base64,${spielPng.toString('base64')}"><figcaption style="padding-top:8px">nachher (Stapeln)</figcaption></figure>
    </div></body></html>`);
  await v.waitForFunction(() => [...document.images].every((i) => i.complete));
  const box = await v.evaluate(() => {
    const d = document.querySelector('div')!.getBoundingClientRect();
    return { width: Math.ceil(d.width), height: Math.ceil(d.height) };
  });
  await v.setViewportSize({ width: Math.max(box.width, 700), height: box.height });
  writeFileSync(join(ziel, 'vorher-nachher.png'), await v.screenshot({ fullPage: true }));
}

const bogen = join(wurzel, 'pruefung-ergebnis', 'kontaktbogen.png');
if (existsSync(bogen)) copyFileSync(bogen, join(ziel, 'kontaktbogen.png'));

await browser.close();
await server.close();
if (fehler.length) {
  console.error(fehler.join('\n'));
  process.exit(1);
}
console.log('Bilder in', ziel);
