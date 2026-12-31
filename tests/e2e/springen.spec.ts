import { expect, type Page, test } from '@playwright/test';
import { oeffnen, schritte } from '../../pruefung/browser';
import { demoPruefen, endePruefenUndNochmal, fehlerSammeln, lesen, nichtsTunBisEnde } from './endlos';
import { echtzeitStart } from './hilfen';

type S = { frei: number; fehl: number; amBoden: boolean; tempo: number; naechster: { abstand: number; b: number } | null };

/** springt so, dass die Mitte des großen Bogens über der Mitte des nächsten Hindernisses liegt (Taste halten) */
async function gutSpielen(page: Page, druecken: () => Promise<void>, loslassen: () => Promise<void>, schritteMax: number): Promise<void> {
  for (let n = 0; n < schritteMax; n++) {
    const s = (await lesen<S>(page)).spiel;
    const a = s?.naechster;
    const ideal = s ? (0.66 * s.tempo - (a?.b ?? 0) - 30) / 2 : 0;
    if (s?.amBoden && a && a.abstand <= ideal && a.abstand > ideal - 16) {
      await druecken();
      await schritte(page, 24);
      await loslassen();
    } else await schritte(page, 2);
  }
}

test('Springen läuft in Echtzeit: Leertaste startet und springt', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=springen&leer&seed=2');
  await echtzeitStart(page);
  await page.waitForTimeout(400);
  await page.keyboard.down('Space');
  await expect.poll(async () => (await lesen<S>(page)).spiel?.amBoden, { timeout: 3000 }).toBe(false);
  await page.keyboard.up('Space');
  expect(fehler).toEqual([]);
});

test('Springen nur mit der Tastatur: lange ohne Lebensverlust, Münzen am Boden, dann bis die Leben weg sind', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=springen&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  await gutSpielen(page, () => page.keyboard.down('Space'), () => page.keyboard.up('Space'), 900);
  const mitte = await lesen<S>(page);
  expect(mitte.phase).toBe('spiel');
  expect(mitte.leben.anzahl).toBe(3);
  expect(mitte.spiel!.frei).toBeGreaterThanOrEqual(20);
  // Münzen liegen zwischen den Hindernissen am Boden: wer läuft, sammelt sie
  expect(mitte.gesammelt ?? 0).toBeGreaterThanOrEqual(3);
  await nichtsTunBisEnde(page);
  const ende = await lesen(page);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.muenzen).toBe(ende.sterne + (ende.sterne === 3 ? 5 : 0) + (ende.gesammelt ?? 0));
  await endePruefenUndNochmal(page, 'springen', false);
  expect(fehler).toEqual([]);
});

test('Springen nur mit der Maus: Klick = Sprung, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=springen&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  await page.mouse.move(320, 180);
  await gutSpielen(page, () => page.mouse.down(), () => page.mouse.up(), 500);
  const mitte = await lesen<S>(page);
  expect(mitte.leben.anzahl).toBe(3);
  expect(mitte.spiel!.frei).toBeGreaterThanOrEqual(10);
  await nichtsTunBisEnde(page);
  await endePruefenUndNochmal(page, 'springen', true);
  expect(fehler).toEqual([]);
});

test('Springen: Demo-Spieler spielt mindestens 45 s und holt mindestens 2 Sterne', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=springen&standbild&seed=1&leer&auto=demo');
  await demoPruefen(page);
  expect(fehler).toEqual([]);
});
