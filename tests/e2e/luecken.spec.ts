import { expect, type Page, test } from '@playwright/test';
import { oeffnen, schritte } from '../../pruefung/browser';
import { BAHN_Y, STELLE_B } from '../../src/spiele/luecken/logik';
import { demoPruefen, endePruefenUndNochmal, fehlerSammeln, lesen, nichtsTunBisEnde } from './endlos';
import { bisEsWirkt, echtzeitStart } from './hilfen';

type S = { bahn: number; gewaehlt: number; sperre: number; stellen: { x: number; zustand: string }[] };

/** schließt jede offene Lücke nach ~0,2 s */
async function gutSpielen(page: Page, loesen: (x: number) => Promise<void>, schritteMax: number): Promise<void> {
  for (let n = 0; n < schritteMax; n++) {
    const s = (await lesen<S>(page)).spiel;
    if (s && s.gewaehlt >= 0 && s.sperre <= 0) {
      await schritte(page, 12);
      await loesen(s.stellen[s.gewaehlt].x + STELLE_B / 2);
      await schritte(page, 1);
    } else await schritte(page, 3);
  }
}

test('Lücken stopfen läuft in Echtzeit: Start, Lücke mit Enter schließen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=luecken&leer&seed=2');
  await echtzeitStart(page);
  await expect.poll(async () => (await lesen<S>(page)).spiel?.gewaehlt ?? -1, { timeout: 8000 }).toBeGreaterThanOrEqual(0);
  await bisEsWirkt(
    () => page.keyboard.press('Enter'),
    async () => (await lesen(page)).punkte >= 1,
  );
  expect(fehler).toEqual([]);
});

test('Lücken stopfen nur mit der Tastatur: viele Bahnen ohne Fehler, dann bis die Leben weg sind', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=luecken&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  await gutSpielen(page, () => page.keyboard.press('Space'), 900);
  const mitte = await lesen<S>(page);
  expect(mitte.phase).toBe('spiel');
  expect(mitte.leben.anzahl).toBe(3);
  expect(mitte.spiel!.bahn).toBeGreaterThanOrEqual(3);
  await nichtsTunBisEnde(page);
  await endePruefenUndNochmal(page, 'luecken', false);
  expect(fehler).toEqual([]);
});

test('Lücken stopfen nur mit der Maus: Lücken anklicken, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=luecken&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  await gutSpielen(page, (x) => page.mouse.click(x, BAHN_Y - 30), 600);
  const mitte = await lesen(page);
  expect(mitte.leben.anzahl).toBe(3);
  expect(mitte.punkte).toBeGreaterThanOrEqual(6);
  await nichtsTunBisEnde(page);
  await endePruefenUndNochmal(page, 'luecken', true);
  expect(fehler).toEqual([]);
});

test('Lücken stopfen: Demo-Spieler spielt mindestens 45 s und holt mindestens 2 Sterne', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=luecken&standbild&seed=1&leer&auto=demo');
  await demoPruefen(page);
  expect(fehler).toEqual([]);
});
