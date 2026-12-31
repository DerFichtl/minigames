import { expect, type Page, test } from '@playwright/test';
import { oeffnen, schritte } from '../../pruefung/browser';
import { demoPruefen, endePruefenUndNochmal, fehlerSammeln, lesen, nichtsTunBisEnde } from './endlos';
import { bisEsWirkt, echtzeitStart } from './hilfen';

type S = { durchgang: number; gestoppt: number; treffer: number; abstand: number | null };

/** spielt gut: drückt, wenn der nächste Block nahe der Zonenmitte steht */
async function gutSpielen(page: Page, druecken: () => Promise<void>, schritteMax: number): Promise<void> {
  for (let n = 0; n < schritteMax; n++) {
    const s = (await lesen<S>(page)).spiel;
    if (s?.abstand != null && Math.abs(s.abstand) < 6) {
      await druecken();
      await schritte(page, 10);
    } else await schritte(page, 1);
  }
}

test('Stopp! läuft in Echtzeit: Leertaste startet, Enter hält einen Block an', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stopp&leer&seed=2');
  expect((await lesen(page)).phase).toBe('titel');
  await echtzeitStart(page);
  await bisEsWirkt(
    () => page.keyboard.press('Enter'),
    async () => ((await lesen<S>(page)).spiel?.gestoppt ?? 0) >= 1,
  );
  expect(fehler).toEqual([]);
});

test('Stopp! nur mit der Tastatur: gut spielen ohne Lebensverlust, dann endlos bis die Leben weg sind', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stopp&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  await gutSpielen(page, () => page.keyboard.press('Space'), 900);
  const mitte = await lesen<S>(page);
  expect(mitte.phase).toBe('spiel');
  expect(mitte.spiel!.durchgang).toBeGreaterThanOrEqual(3);
  expect(mitte.spiel!.treffer).toBe(mitte.spiel!.gestoppt);
  expect(mitte.leben.anzahl).toBe(3);
  await nichtsTunBisEnde(page);
  expect((await lesen(page)).punkte).toBe(mitte.punkte);
  await endePruefenUndNochmal(page, 'stopp', false);
  expect(fehler).toEqual([]);
});

test('Stopp! nur mit der Maus: Klick hält an, Fehlklick kostet ein Leben, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=stopp&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  await gutSpielen(page, () => page.mouse.click(320, 180), 500);
  expect((await lesen(page)).leben.anzahl).toBe(3);
  // jetzt absichtlich daneben: Klick, sobald der Block weit weg von der Zone ist
  for (let n = 0; n < 400 && (await lesen(page)).leben.anzahl === 3; n++) {
    const s = (await lesen<S>(page)).spiel;
    if (s?.abstand != null && Math.abs(s.abstand) > 60) await page.mouse.click(320, 180);
    await schritte(page, 2);
  }
  expect((await lesen(page)).leben.anzahl).toBe(2);
  await nichtsTunBisEnde(page);
  await endePruefenUndNochmal(page, 'stopp', true);
  expect(fehler).toEqual([]);
});

test('Stopp!: Demo-Spieler spielt mindestens 45 s und holt mindestens 2 Sterne', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stopp&standbild&seed=1&leer&auto=demo');
  await demoPruefen(page);
  expect(fehler).toEqual([]);
});
