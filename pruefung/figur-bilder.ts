/**
 * Bilder der gemeinsamen Spielfigur (deviceScaleFactor 2) nach bilder/: `npx tsx pruefung/figur-bilder.ts`
 * figur-bogen.png (alle Ansichten, Stimmungen, Größen, Bewegungen), figur-ende-freut/-aergert.png,
 * figur-uebersicht.png (Bogen + Springen, Ausweichen, Auffangen, Spurwechsel, Ende-Tafeln, Merken-Zuschauer),
 * zuschauer.png (die 9 Spiele ohne eigene Figur mit Zuschauer).
 * Erwartet die Spielbilder aus `npm run bilder` (springen, ausweichen, auffangen, spurwechsel, merken).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { bis, oeffnen, schritte, spielStarten } from './browser';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const ziel = join(wurzel, 'bilder');
const server = await createServer({ root: wurzel, logLevel: 'error', server: { port: 5194, strictPort: false } });
await server.listen();
const basis = server.resolvedUrls?.local[0] ?? 'http://localhost:5194/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
const fehler: string[] = [];
page.on('pageerror', (e) => fehler.push(e.message));

await oeffnen(page, basis, '?figur&standbild&seed=1');
await schritte(page, 80);
await page.screenshot({ path: join(ziel, 'figur-bogen.png') });

// Ende-Tafel: freut sich (Demo, ≥ 2 Sterne) und ärgert sich (nichts tun, 0 Sterne)
await oeffnen(page, basis, '?spiel=ausweichen&standbild&seed=1&leer&auto=demo');
await spielStarten(page);
await bis(page, (i) => i?.phase === 'ende', 6000, 30);
await schritte(page, 150);
await page.screenshot({ path: join(ziel, 'figur-ende-freut.png') });
await oeffnen(page, basis, '?spiel=auffangen&standbild&seed=1&leer');
await spielStarten(page);
await bis(page, (i) => i?.phase === 'ende', 6000, 30);
await schritte(page, 40);
await page.screenshot({ path: join(ziel, 'figur-ende-aergert.png') });

const kacheln: [string, string][] = [
  ['figur-bogen.png', 'Figur: Ansichten, Stimmungen, Bewegungen'],
  ['springen-spiel.png', 'Springen: Läufer = Figur'],
  ['ausweichen-spiel.png', 'Ausweichen: Figur von vorne'],
  ['auffangen-spiel.png', 'Auffangen: Figur trägt die Schale'],
  ['spurwechsel-spiel.png', 'Spurwechsel: Figur im offenen Auto'],
  ['figur-ende-freut.png', 'Ende-Tafel: ≥ 2 Sterne, freut sich'],
  ['figur-ende-aergert.png', 'Ende-Tafel: 0 Sterne, ärgert sich'],
  ['merken-spiel.png', 'Muster Zuschauer (Merken), zur Entscheidung'],
];
const html = kacheln
  .filter(([f]) => existsSync(join(ziel, f)))
  .map(([f, t]) => `<figure><img src="data:image/png;base64,${readFileSync(join(ziel, f)).toString('base64')}"><figcaption>${t}</figcaption></figure>`)
  .join('');
const v = await browser.newPage({ viewport: { width: 1000, height: 400 }, deviceScaleFactor: 1 });
await v.setContent(`<html><body style="margin:0;background:#0E1020;font:bold 18px sans-serif;color:#F2F4FF">
  <div style="display:grid;grid-template-columns:repeat(2,640px);gap:16px;padding:16px">${html}</div>
  <style>figure{margin:0}img{width:640px;height:360px;display:block}figcaption{padding:6px 2px}</style></body></html>`);
await v.waitForFunction(() => [...document.images].every((i) => i.complete));
writeFileSync(join(ziel, 'figur-uebersicht.png'), await v.screenshot({ fullPage: true }));

// Zuschauer-Bogen: die 9 Spiele ohne eigene Figur (Spielbild mit Zuschauer links/rechts unten)
const zuschauerSpiele: [string, string][] = [
  ['stapeln', 'Stapeln'],
  ['stopp', 'Stopp!'],
  ['schnelltaste', 'Schnelltaste'],
  ['fangmich', 'Fang mich'],
  ['klickjagd', 'Klick-Jagd'],
  ['farbwort', 'Gleiche Farbe'],
  ['luecken', 'Lücken stopfen'],
  ['schloss', 'Schloss'],
  ['anders', 'Das Andere'],
];
const zhtml = zuschauerSpiele
  .filter(([id]) => existsSync(join(ziel, `${id}-spiel.png`)))
  .map(([id, t]) => `<figure><img src="data:image/png;base64,${readFileSync(join(ziel, `${id}-spiel.png`)).toString('base64')}"><figcaption>${t}</figcaption></figure>`)
  .join('');
await v.setViewportSize({ width: 1000, height: 400 });
await v.setContent(`<html><body style="margin:0;background:#0E1020;font:bold 18px sans-serif;color:#F2F4FF">
  <div style="display:grid;grid-template-columns:repeat(3,640px);gap:16px;padding:16px">${zhtml}</div>
  <style>figure{margin:0}img{width:640px;height:360px;display:block}figcaption{padding:6px 2px}</style></body></html>`);
await v.waitForFunction(() => [...document.images].every((i) => i.complete));
writeFileSync(join(ziel, 'zuschauer.png'), await v.screenshot({ fullPage: true }));

await browser.close();
await server.close();
if (fehler.length) {
  console.error(fehler.join('\n'));
  process.exit(1);
}
console.log('Figur-Bilder in', ziel);
