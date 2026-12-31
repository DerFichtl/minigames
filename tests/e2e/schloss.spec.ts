import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';
import { schachtX, STUFEN } from '../../src/spiele/schloss/logik';

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

interface SInfo {
  phase: string;
  leben: { anzahl: number; max: number } | null;
  punkte: number;
  rundenDauer: number;
  sterne: number | null;
  spiel: { nr: number; offen: number; phase: string; auswahl: number; stifte: number[]; zaehne: number[] } | null;
}
const si = async (p: Page) => (await info(p)) as unknown as SInfo;

test('Schloss in Echtzeit: Start, Pfeil hoch verstellt den Stift', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=schloss&leer&seed=2');
  await echtzeitStart(page);
  // Pfeil hoch, bis sich der gewählte Stift um genau eine Stufe ändert (verschluckte Drücke zählen nicht)
  let vorher = (await si(page)).spiel!;
  await bisEsWirkt(
    async () => {
      vorher = (await si(page)).spiel!;
      await page.keyboard.press('ArrowUp');
    },
    async () => {
      const s = (await si(page)).spiel!;
      return s.stifte.some((v, i) => v !== vorher.stifte[i]);
    },
  );
  const s1 = (await si(page)).spiel!;
  const i = s1.stifte.findIndex((v, k) => v !== vorher.stifte[k]);
  expect(s1.stifte[i]).toBe((vorher.stifte[i] % STUFEN) + 1);
  expect(fehler).toEqual([]);
});

test('Schloss nur mit Tastatur: 20 s Schlösser öffnen, dann Zeit ablaufen lassen bis zum Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=schloss&standbild&seed=3');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  let n = 0;
  while ((await si(page)).phase === 'spiel' && (await si(page)).rundenDauer < 20 && n < 3000) {
    const s = (await si(page)).spiel!;
    if (s.phase === 'stellen') {
      const i = s.auswahl;
      if (s.stifte[i] === s.zaehne[i]) await page.keyboard.press('ArrowRight');
      else {
        const hoch = (s.zaehne[i] - s.stifte[i] + STUFEN) % STUFEN;
        await page.keyboard.press(hoch <= STUFEN / 2 ? 'ArrowUp' : 'KeyS');
      }
    }
    await schritte(page, 12);
    n++;
  }
  const mitte = await si(page);
  expect(mitte.spiel!.offen).toBeGreaterThanOrEqual(5);
  expect(mitte.leben!.anzahl).toBe(3);
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await si(page);
  expect(i.sterne).toBeGreaterThanOrEqual(1);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.schloss.runden).toBe(1);
  expect(fehler).toEqual([]);
});

test('Schloss nur mit der Maus: Stifte anklicken, Fehlgriff, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=schloss&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await si(page)).phase).toBe('spiel');
  let n = 0;
  let fehlgriff = false;
  while ((await si(page)).phase === 'spiel' && (await si(page)).rundenDauer < 20 && n < 3000) {
    const s = (await si(page)).spiel!;
    if (s.phase === 'stellen') {
      let k = s.stifte.findIndex((v, j) => v !== s.zaehne[j]);
      // einmal absichtlich einen passenden Stift anklicken
      if (!fehlgriff && s.nr === 2) {
        const p = s.stifte.findIndex((v, j) => v === s.zaehne[j]);
        if (p >= 0) {
          k = p;
          fehlgriff = true;
        }
      }
      if (k >= 0) await page.mouse.click(schachtX(k, s.stifte.length), 180);
    }
    await schritte(page, 12);
    n++;
  }
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await si(page);
  expect(fehlgriff).toBe(true);
  expect(i.spiel!.offen).toBeGreaterThanOrEqual(5);
  expect(i.punkte).toBeLessThan(i.spiel!.offen * 2);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const j = await si(page);
  expect(j.phase).toBe('spiel');
  expect(j.punkte).toBe(0);
  expect(fehler).toEqual([]);
});

test('Schloss: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=schloss&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await si(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
