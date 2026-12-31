import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';
import { SPUR_Y } from '../../src/spiele/spurwechsel/logik';

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

type Info = {
  phase: string;
  punkte: number;
  rundenDauer: number;
  sterne: number;
  spiel: {
    spur: number;
    unfaelle: number;
    muenzen: number;
    naechste: { abstand: number; belegt: boolean[]; muenze: number | null } | null;
  } | null;
};
const lesen = async (page: Page) => (await info(page)) as unknown as Info;

/** Spielt die Runde: kurz vor jeder Reihe in eine freie Spur (Münze bevorzugt) */
async function spielen(page: Page, waehlen: (von: number, nach: number) => Promise<void>): Promise<void> {
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 3000) {
    const s = (await lesen(page)).spiel;
    const r = s?.naechste;
    if (s && r && r.abstand < 170) {
      const frei = [0, 1, 2].filter((i) => !r.belegt[i]);
      const ziel = r.muenze ?? (r.belegt[s.spur] ? frei.sort((a, b) => Math.abs(a - s.spur) - Math.abs(b - s.spur))[0] : s.spur);
      if (ziel !== s.spur) await waehlen(s.spur, ziel);
    }
    await schritte(page, 3);
    n++;
  }
}

test('Spurwechsel läuft in Echtzeit: Start, Pfeil hoch wechselt die Spur', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=spurwechsel&leer&seed=2');
  await echtzeitStart(page);
  // Pfeil hoch, bis die Spur wechselt (während der Blende nimmt das Spiel keine Eingabe)
  await bisEsWirkt(
    () => page.keyboard.press('ArrowUp'),
    async () => (await lesen(page)).spiel?.spur === 0,
  );
  expect(fehler).toEqual([]);
});

test('Spurwechsel nur mit der Tastatur (Pfeile und W/S): Ziel, Speicherstand, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=spurwechsel&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  let wasd = false;
  await spielen(page, async (von, nach) => {
    wasd = !wasd;
    const hoch = wasd ? 'KeyW' : 'ArrowUp';
    const runter = wasd ? 'KeyS' : 'ArrowDown';
    for (let i = 0; i < Math.abs(nach - von); i++) {
      await page.keyboard.press(nach < von ? hoch : runter);
      await schritte(page, 1);
    }
  });
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBeGreaterThanOrEqual(26);
  expect(i.rundenDauer).toBeGreaterThan(20);
  expect(i.rundenDauer).toBeLessThan(40);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.spurwechsel.runden).toBe(1);
  // eingesammelte Münzen zählen für die Währung: Sterne-Münzen (+5 beim ersten Mal 3 Sterne) + gesammelt
  const gesammelt = (i as unknown as { gesammelt: number }).gesammelt;
  expect(gesammelt).toBeGreaterThanOrEqual(4);
  expect(gespeichert.muenzen).toBe(i.sterne + (i.sterne === 3 ? 5 : 0) + gesammelt);
  await schritte(page, 60);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Spurwechsel nur mit der Maus: Spur anklicken, Ziel, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=spurwechsel&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  await spielen(page, async (_von, nach) => {
    await page.mouse.click(400, SPUR_Y[nach]);
    await schritte(page, 1);
  });
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBeGreaterThanOrEqual(26);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Spurwechsel: Demo-Spieler kommt mit Sternen ins Ziel', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=spurwechsel&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await lesen(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
