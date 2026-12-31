/**
 * Prüfwerkzeug (Konzept Abschnitt 10): `npm run pruefung`
 * 1. Code-Regeln, 2. Zufalls-Spieler bis zum Ende, 3. Paletten-Pixelprüfung mit Effekten aus + Kontaktbogen.
 * Ergebnis: Bericht und Bilder in pruefung-ergebnis/. Exit-Code 1 bei Befunden.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';
import { SPIELE } from '../src/spiele';
import { bildPruefen } from './bild';
import { bis, info, oeffnen, pixel, schritte, spielStarten } from './browser';
import { type Befund, codeRegeln } from './code';
import { figurGroessenImCode, figurPruefen } from './figur';
import { laufPruefen } from './lauf';

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const ausgabe = join(wurzel, 'pruefung-ergebnis');
mkdirSync(ausgabe, { recursive: true });

const befunde: Befund[] = [];
const bericht: string[] = ['# Prüfung', ''];

// 1. Code
const code = [...codeRegeln(wurzel, SPIELE), ...figurPruefen(), ...figurGroessenImCode(wurzel)];
befunde.push(...code);
bericht.push(`## 1. Code-Regeln: ${code.length} Befunde`, ...code.map((b) => `- ${b.ort}: ${b.text}`), '');

// 2. Laufen
const lauf = laufPruefen(SPIELE);
befunde.push(...lauf.befunde);
bericht.push(
  `## 2. Zufalls-Spieler: ${lauf.befunde.length} Befunde`,
  ...lauf.zeilen.map((z) => `- ${z}`),
  ...lauf.befunde.map((b) => `- ${b.ort}: ${b.text}`),
  '',
);

// 3. Bild
const server = await createServer({ root: wurzel, logLevel: 'error', server: { port: 5191, strictPort: false } });
await server.listen();
const basis = server.resolvedUrls?.local[0] ?? 'http://localhost:5191/';
const browser = await chromium.launch();
const bildZeilen: string[] = [];
const bogen: { name: string; png: Buffer }[] = [];

interface Ansicht {
  name: string;
  query: string;
  vorbereiten: (p: Page) => Promise<void>;
}

const ansichten: Ansicht[] = [
  { name: 'muster', query: '?muster', vorbereiten: (p) => schritte(p, 50) },
  // Map: neu (nur 2 offen), alles offen, genug Münzen und Level (Orte leuchten gold)
  { name: 'map', query: '?karte', vorbereiten: (p) => schritte(p, 40) },
  { name: 'map-alle', query: '?frei=alle', vorbereiten: (p) => schritte(p, 40) },
  { name: 'map-geld', query: '?muenzen=30&xp=160', vorbereiten: (p) => schritte(p, 40) },
  // Figur: Teile-Bogen, Auto-Entwürfe, Schrank
  { name: 'varianten', query: '?varianten', vorbereiten: (p) => schritte(p, 10) },
  { name: 'autos', query: '?autos', vorbereiten: (p) => schritte(p, 10) },
  { name: 'schrank', query: '?schrank', vorbereiten: (p) => schritte(p, 40) },
  ...SPIELE.flatMap((s): Ansicht[] => [
    { name: `${s.id}-titel`, query: `?spiel=${s.id}&auto=demo`, vorbereiten: (p) => schritte(p, 10) },
    {
      name: `${s.id}-spiel`,
      query: `?spiel=${s.id}&auto=demo`,
      vorbereiten: async (p) => {
        await spielStarten(p);
        await schritte(p, 60 * 6);
      },
    },
    {
      name: `${s.id}-ende`,
      query: `?spiel=${s.id}&auto=demo`,
      vorbereiten: async (p) => {
        await spielStarten(p);
        await bis(p, (i) => i?.phase === 'ende', 60 * 200, 30); // endlose Spiele: bis 200 s
        await schritte(p, 120);
      },
    },
  ]),
];

const fehlerSeite: string[] = [];
for (const a of ansichten) {
  for (const effekte of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: effekte ? 2 : 1 });
    page.on('pageerror', (e) => fehlerSeite.push(`${a.name}: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') fehlerSeite.push(`${a.name}: ${m.text()}`);
    });
    await oeffnen(page, basis, `${a.query}&standbild&seed=1&leer${effekte ? '' : '&effekte=aus'}`);
    await a.vorbereiten(page);
    if (!effekte) {
      const { daten, breite } = await pixel(page);
      const r = bildPruefen(daten, breite);
      const anteil = ((r.falsch / r.pixel) * 100).toFixed(3);
      bildZeilen.push(`- ${a.name}: ${r.falsch} von ${r.pixel} Pixeln außerhalb der Palette (${anteil} %), ${r.kanten} Kantenpixel aus drei Farben`);
      if (r.falsch > 0)
        befunde.push({
          teil: 'bild',
          ort: a.name,
          text: `${r.falsch} Pixel außerhalb der Palette, z. B. ${r.beispiele
            .map((b) => `${b.farbe}×${b.anzahl} bei ${b.x},${b.y}`)
            .join(', ')}`,
        });
      const i = await info(page);
      if (a.name.endsWith('-ende') && i?.phase !== 'ende')
        befunde.push({ teil: 'bild', ort: a.name, text: `Ende nicht erreicht (Phase ${i?.phase})` });
    } else {
      const png = await page.screenshot();
      writeFileSync(join(ausgabe, `${a.name}.png`), png);
      bogen.push({ name: a.name, png });
    }
    await page.close();
  }
}
for (const f of fehlerSeite) befunde.push({ teil: 'bild', ort: 'Browser', text: f });

// Kontaktbogen: alle Ansichten (mit Effekten) in einem Bild
{
  const spalten = 3;
  const page = await browser.newPage({ viewport: { width: 1000, height: 400 }, deviceScaleFactor: 1 });
  const kacheln = bogen
    .map(
      (b) =>
        `<figure><img src="data:image/png;base64,${b.png.toString('base64')}"><figcaption>${b.name}</figcaption></figure>`,
    )
    .join('');
  await page.setContent(
    `<html><body style="margin:0;background:#0E1020;font:bold 18px sans-serif;color:#F2F4FF">
     <div style="display:grid;grid-template-columns:repeat(${spalten},640px);gap:16px;padding:16px">${kacheln}</div>
     <style>figure{margin:0}img{width:640px;height:360px;display:block}figcaption{padding:6px 2px}</style></body></html>`,
  );
  await page.waitForFunction(() => [...document.images].every((i) => i.complete));
  writeFileSync(join(ausgabe, 'kontaktbogen.png'), await page.screenshot({ fullPage: true }));
  await page.close();
}
await browser.close();
await server.close();

const bildBefunde = befunde.filter((b) => b.teil === 'bild');
bericht.push(`## 3. Bild (Effekte aus): ${bildBefunde.length} Befunde`, ...bildZeilen, ...bildBefunde.map((b) => `- ${b.ort}: ${b.text}`), '');
bericht.push(`**Gesamt: ${befunde.length} Befunde.** Kontaktbogen: pruefung-ergebnis/kontaktbogen.png`);
writeFileSync(join(ausgabe, 'bericht.md'), bericht.join('\n') + '\n');
console.log(bericht.join('\n'));
process.exit(befunde.length ? 1 : 0);
