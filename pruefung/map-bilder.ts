/**
 * Bilder der Map (deviceScaleFactor 2) nach bilder/: `npm run bilder:map`
 * map-neu (neuer Stand, nur 2 offen), map-alle (?frei=alle), map-muenzflug und map-freischalten (Schnelltaste wird frei).
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';
import { bis, oeffnen, schritte } from './browser';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const ziel = join(wurzel, 'bilder');
mkdirSync(ziel, { recursive: true });

const server = await createServer({ root: wurzel, logLevel: 'error', server: { port: 5193, strictPort: false } });
await server.listen();
const basis = server.resolvedUrls?.local[0] ?? 'http://localhost:5193/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
const fehler: string[] = [];
page.on('pageerror', (e) => fehler.push(e.message));

const da = (p: Page) => bis(p, (i) => (i as { ziel?: number } | null)?.ziel === -1, 400, 2);

await oeffnen(page, basis, '?standbild&seed=1&leer');
await schritte(page, 40);
await page.screenshot({ path: join(ziel, 'map-neu.png') });

await oeffnen(page, basis, '?standbild&seed=1&leer&frei=alle');
await schritte(page, 40);
// Figur in die Mitte der Insel laufen lassen
for (const t of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
  await page.keyboard.press(t);
  await schritte(page, 2);
  await da(page);
}
await schritte(page, 30);
await page.screenshot({ path: join(ziel, 'map-alle.png') });

await oeffnen(page, basis, '?standbild&seed=1&leer&muenzen=12&xp=40');
await schritte(page, 40);
for (let k = 0; k < 2; k++) {
  await page.keyboard.press('ArrowRight');
  await schritte(page, 2);
  await da(page);
}
await schritte(page, 20);
await page.keyboard.press('Space');
await schritte(page, Number(process.env.FLUG ?? 22));
await page.screenshot({ path: join(ziel, 'map-muenzflug.png') });
await schritte(page, Number(process.env.FREI ?? 26));
await page.screenshot({ path: join(ziel, 'map-freischalten.png') });

await browser.close();
await server.close();
if (fehler.length) {
  console.error(fehler.join('\n'));
  process.exit(1);
}
console.log('Map-Bilder in', ziel);
