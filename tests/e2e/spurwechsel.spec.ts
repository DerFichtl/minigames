import { expect, type Page, test } from '@playwright/test';
import { oeffnen, schritte } from '../../pruefung/browser';
import { SPUR_Y } from '../../src/spiele/spurwechsel/logik';
import { demoPruefen, endePruefenUndNochmal, fehlerSammeln, lesen, nichtsTunBisEnde } from './endlos';
import { bisEsWirkt, echtzeitStart } from './hilfen';

type S = {
  spur: number;
  unfaelle: number;
  muenzen: number;
  naechste: { abstand: number; belegt: boolean[]; muenze: number | null } | null;
};

/** fährt kurz vor jeder Reihe in eine freie Spur (Münze bevorzugt) */
async function gutSpielen(page: Page, waehlen: (von: number, nach: number) => Promise<void>, schritteMax: number): Promise<void> {
  for (let n = 0; n < schritteMax; n++) {
    const s = (await lesen<S>(page)).spiel;
    const r = s?.naechste;
    if (s && r && r.abstand < 170) {
      const frei = [0, 1, 2].filter((i) => !r.belegt[i]);
      const ziel = r.muenze ?? (r.belegt[s.spur] ? frei.sort((a, b) => Math.abs(a - s.spur) - Math.abs(b - s.spur))[0] : s.spur);
      if (ziel !== s.spur) await waehlen(s.spur, ziel);
    }
    await schritte(page, 3);
  }
}

test('Spurwechsel läuft in Echtzeit: Start, Pfeil hoch wechselt die Spur', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=spurwechsel&leer&seed=2');
  await echtzeitStart(page);
  await bisEsWirkt(
    () => page.keyboard.press('ArrowUp'),
    async () => (await lesen<S>(page)).spiel?.spur === 0,
  );
  expect(fehler).toEqual([]);
});

test('Spurwechsel nur mit der Tastatur (Pfeile und W/S): lange ohne Unfall, Münzen zählen, dann bis die Leben weg sind', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=spurwechsel&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  let wasd = false;
  await gutSpielen(
    page,
    async (von, nach) => {
      wasd = !wasd;
      for (let i = 0; i < Math.abs(nach - von); i++) {
        await page.keyboard.press(nach < von ? (wasd ? 'KeyW' : 'ArrowUp') : wasd ? 'KeyS' : 'ArrowDown');
        await schritte(page, 1);
      }
    },
    600,
  );
  const mitte = await lesen<S>(page);
  expect(mitte.phase).toBe('spiel');
  expect(mitte.leben.anzahl).toBe(3);
  expect(mitte.punkte).toBeGreaterThanOrEqual(20);
  expect(mitte.gesammelt ?? 0).toBeGreaterThanOrEqual(1);
  await nichtsTunBisEnde(page);
  const ende = await lesen(page);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  // eingesammelte Münzen zählen für die Währung: Sterne-Münzen (+5 beim ersten Mal 3 Sterne) + gesammelt
  expect(gespeichert.muenzen).toBe(ende.sterne + (ende.sterne === 3 ? 5 : 0) + (ende.gesammelt ?? 0));
  await endePruefenUndNochmal(page, 'spurwechsel', false);
  expect(fehler).toEqual([]);
});

test('Spurwechsel nur mit der Maus: Spur anklicken, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=spurwechsel&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  await gutSpielen(
    page,
    async (_von, nach) => {
      await page.mouse.click(400, SPUR_Y[nach]);
      await schritte(page, 1);
    },
    500,
  );
  expect((await lesen(page)).leben.anzahl).toBe(3);
  await nichtsTunBisEnde(page);
  await endePruefenUndNochmal(page, 'spurwechsel', true);
  expect(fehler).toEqual([]);
});

test('Spurwechsel: Demo-Spieler spielt mindestens 45 s und holt mindestens 2 Sterne', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=spurwechsel&standbild&seed=1&leer&auto=demo');
  await demoPruefen(page);
  expect(fehler).toEqual([]);
});
