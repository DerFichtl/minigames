import { expect, type Page, test } from '@playwright/test';
import { oeffnen, schritte } from '../../pruefung/browser';
import { demoPruefen, endePruefenUndNochmal, fehlerSammeln, lesen, nichtsTunBisEnde } from './endlos';

type S = {
  runde: number;
  phase: string;
  anders: number;
  rahmen: number;
  spalten: number;
  orte: { x: number; y: number }[];
  ergebnisse: number[];
};

async function aufSuche(page: Page): Promise<S | null> {
  for (let i = 0; i < 300; i++) {
    const s = (await lesen<S>(page)).spiel;
    if (s?.phase === 'suchen' || (await lesen(page)).phase !== 'spiel') return s;
    await schritte(page, 3);
  }
  return null;
}

test('Das Andere läuft in Echtzeit: Start, Klick auf die Abweichung', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=anders&leer&seed=2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await lesen<S>(page)).spiel?.phase, { timeout: 8000 }).toBe('suchen');
  const s = (await lesen<S>(page)).spiel!;
  const o = s.orte[s.anders];
  await page.mouse.click(o.x, o.y);
  await expect.poll(async () => (await lesen(page)).punkte).toBeGreaterThanOrEqual(1);
  expect(fehler).toEqual([]);
});

test('Das Andere nur mit der Tastatur: Rahmen mit Pfeilen/WASD, 12 Runden ohne Fehler, dann bis die Leben weg sind', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=anders&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  for (let n = 0; n < 12; n++) {
    const s = (await aufSuche(page))!;
    const zc = s.anders % s.spalten;
    const zr = Math.floor(s.anders / s.spalten);
    let c = s.rahmen % s.spalten;
    let r = Math.floor(s.rahmen / s.spalten);
    const wasd = n % 2 === 1;
    while (c !== zc) {
      await page.keyboard.press(zc > c ? (wasd ? 'KeyD' : 'ArrowRight') : wasd ? 'KeyA' : 'ArrowLeft');
      await schritte(page, 1);
      c += Math.sign(zc - c);
    }
    while (r !== zr) {
      await page.keyboard.press(zr > r ? (wasd ? 'KeyS' : 'ArrowDown') : wasd ? 'KeyW' : 'ArrowUp');
      await schritte(page, 1);
      r += Math.sign(zr - r);
    }
    expect((await lesen<S>(page)).spiel!.rahmen).toBe(s.anders);
    await page.keyboard.press('Space');
    await schritte(page, 60);
  }
  const mitte = await lesen<S>(page);
  expect(mitte.spiel!.runde).toBe(12);
  expect(mitte.punkte).toBe(36);
  expect(mitte.leben.anzahl).toBe(3);
  await nichtsTunBisEnde(page);
  await endePruefenUndNochmal(page, 'anders', false);
  expect(fehler).toEqual([]);
});

test('Das Andere nur mit der Maus: Fehlklick kostet ein Leben, Treffer zählt, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=anders&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  for (let n = 0; n < 6; n++) {
    const s = (await aufSuche(page))!;
    if (n === 0) {
      const falsch = s.orte[(s.anders + 1) % s.orte.length];
      await page.mouse.click(falsch.x, falsch.y);
      await schritte(page, 30);
      expect((await lesen(page)).leben.anzahl).toBe(2);
    }
    const o = s.orte[s.anders];
    await page.mouse.click(o.x, o.y);
    await schritte(page, 60);
  }
  const mitte = await lesen(page);
  // erste Runde mit einem Fehlgriff: höchstens 2 statt 3
  expect(mitte.punkte).toBeGreaterThanOrEqual(15);
  expect(mitte.punkte).toBeLessThanOrEqual(17);
  await nichtsTunBisEnde(page);
  await endePruefenUndNochmal(page, 'anders', true);
  expect(fehler).toEqual([]);
});

test('Das Andere: Demo-Spieler spielt mindestens 45 s und holt mindestens 2 Sterne', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=anders&standbild&seed=1&leer&auto=demo');
  await demoPruefen(page);
  expect(fehler).toEqual([]);
});
