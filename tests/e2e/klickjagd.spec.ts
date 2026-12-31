import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';
import { feldMitte } from '../../src/spiele/klickjagd/logik';

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

interface KInfo {
  phase: string;
  leben: { anzahl: number; max: number } | null;
  punkte: number;
  rundenDauer: number;
  sterne: number | null;
  fortschritt: [number, number] | null;
  spiel: { ziel: { feld: number; alter: number } | null; auswahl: number; treffer: number; fehl: number; nr: number } | null;
}
const ki = async (p: Page) => (await info(p)) as unknown as KInfo;

test('Klick-Jagd in Echtzeit: Start, Zifferntaste trifft', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=klickjagd&leer&seed=2');
  await echtzeitStart(page);
  // Taste für das gerade sichtbare Ziel drücken, bis ein Treffer zählt (Ziele laufen auch ab)
  await bisEsWirkt(
    async () => {
      await expect.poll(async () => (await ki(page)).spiel?.ziel?.feld ?? null, { timeout: 10_000 }).not.toBeNull();
      const f = (await ki(page)).spiel!.ziel?.feld;
      if (f !== undefined) await page.keyboard.press(`Digit${f + 1}`);
    },
    async () => ((await ki(page)).spiel?.treffer ?? 0) >= 1,
  );
  expect(fehler).toEqual([]);
});

test('Klick-Jagd nur mit Tastatur: Ziffern, Ziffernblock und Pfeile 20 s ohne Fehler, dann ablaufen lassen bis zum Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=klickjagd&standbild&seed=3');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await ki(page)).phase).toBe('spiel');
  const block = [7, 8, 9, 4, 5, 6, 1, 2, 3];
  let n = 0;
  let art = 0;
  while ((await ki(page)).phase === 'spiel' && (await ki(page)).rundenDauer < 20 && n < 600) {
    const s = (await ki(page)).spiel!;
    if (s.ziel && s.ziel.alter > 0.3) {
      const f = s.ziel.feld;
      if (art % 3 === 0) await page.keyboard.press(`Digit${f + 1}`);
      else if (art % 3 === 1) await page.keyboard.press(`Numpad${block[f]}`);
      else {
        // Pfeile: Rahmen Feld für Feld hinschieben, dann Leertaste
        let a = s.auswahl;
        while (a !== f) {
          const dx = (f % 3) - (a % 3);
          const dy = Math.floor(f / 3) - Math.floor(a / 3);
          await page.keyboard.press(dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp');
          await schritte(page, 1);
          a = (await ki(page)).spiel!.auswahl;
        }
        await page.keyboard.press('Space');
      }
      art++;
    }
    await schritte(page, 3);
    n++;
  }
  const mitte = await ki(page);
  expect(mitte.spiel!.treffer).toBeGreaterThanOrEqual(15);
  expect(mitte.spiel!.fehl).toBe(0);
  expect(mitte.leben!.anzahl).toBe(3);
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await ki(page);
  expect(i.spiel!.fehl).toBe(3);
  expect(i.sterne).toBeGreaterThanOrEqual(1);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.klickjagd.runden).toBe(1);
  expect(fehler).toEqual([]);
});

test('Klick-Jagd nur mit der Maus: falsches Feld, Treffer, Ablauf kostet Leben, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=klickjagd&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await ki(page)).phase).toBe('spiel');
  let n = 0;
  let erstes = true;
  while ((await ki(page)).phase === 'spiel' && n < 900) {
    const s = (await ki(page)).spiel!;
    if (s.ziel && s.ziel.alter > 0.35) {
      if (erstes) {
        const falsch = feldMitte((s.ziel.feld + 4) % 9);
        await page.mouse.click(falsch.x, falsch.y);
        erstes = false;
      } else if (s.nr % 5 !== 0) {
        // jedes 5. Ziel ablaufen lassen
        const m = feldMitte(s.ziel.feld);
        await page.mouse.click(m.x, m.y);
      }
    }
    await schritte(page, 3);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 200, 5);
  const i = await ki(page);
  expect(i.phase).toBe('ende');
  expect(i.spiel!.fehl).toBe(3);
  expect(i.spiel!.treffer).toBe(12);
  expect(i.leben!.anzahl).toBe(0);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const j = await ki(page);
  expect(j.phase).toBe('spiel');
  expect(j.punkte).toBe(0);
  expect(j.leben!.anzahl).toBe(3);
  expect(fehler).toEqual([]);
});

test('Klick-Jagd: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=klickjagd&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await ki(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
