import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';
import { FELDER } from '../../src/spiele/schnelltaste/logik';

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
  leben: { anzahl: number };
  spiel: { phase: string; richtung: 0 | 1 | 2 | 3 | null; ergebnisse: string[] } | null;
};
const lesen = async (page: Page) => (await info(page)) as unknown as Info;
const TASTEN = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft'];
const WASD = ['KeyW', 'KeyD', 'KeyS', 'KeyA'];

/** Schritt für Schritt warten, bis ein Pfeil gilt; gibt seine Richtung zurück */
async function aufPfeilWarten(page: Page): Promise<0 | 1 | 2 | 3 | null> {
  for (let i = 0; i < 400; i++) {
    const r = (await lesen(page)).spiel;
    if (r?.richtung != null) return r.richtung;
    if ((await lesen(page)).phase !== 'spiel') return null;
    await schritte(page, 2);
  }
  return null;
}

test('Schnelltaste läuft in Echtzeit: Start, Pfeiltaste zählt', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=schnelltaste&leer&seed=2');
  await echtzeitStart(page);
  await bisEsWirkt(
    async () => {
      await expect.poll(async () => (await lesen(page)).spiel?.richtung ?? null, { timeout: 10_000 }).not.toBeNull();
      const r = (await lesen(page)).spiel?.richtung;
      if (r !== null && r !== undefined) await page.keyboard.press(TASTEN[r]);
    },
    async () => ((await lesen(page)).spiel?.ergebnisse.length ?? 0) >= 1,
  );
  expect(['schnell', 'gut', 'langsam']).toContain((await lesen(page)).spiel!.ergebnisse[0]);
  expect(fehler).toEqual([]);
});

test('Schnelltaste nur mit der Tastatur (Pfeile und WASD): 12 richtig, dann 3 falsch, Leben weg, Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=schnelltaste&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 20) {
    const r = await aufPfeilWarten(page);
    if (r === null) break;
    await schritte(page, 18); // 0,3 s Reaktion
    const t = n >= 12 ? (r + 1) % 4 : r; // ab dem 13. Pfeil falsche Richtung
    await page.keyboard.press(n % 2 ? WASD[t] : TASTEN[t]);
    await schritte(page, 2);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBe(36); // 12 × schnell und richtig
  expect(i.leben.anzahl).toBe(0);
  expect(i.sterne).toBe(1);
  expect(i.rundenDauer).toBeGreaterThan(20);
  expect(i.rundenDauer).toBeLessThan(60);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.schnelltaste.best).toBe(36);
  // Ende-Tafel: Pfeil nach rechts wählt „Zur Map“, nach links wieder „Nochmal“, Enter startet neu
  await schritte(page, 60);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Schnelltaste nur mit der Maus: Felder anklicken, Fehler kosten Leben, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=schnelltaste&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 20) {
    const r = await aufPfeilWarten(page);
    if (r === null) break;
    await schritte(page, 36); // 0,6 s mit der Maus
    const f = FELDER[r];
    // Pfeil 5 und ab dem 11. absichtlich falsch: Feld gegenüber
    const ziel = n === 4 || n >= 10 ? FELDER[((r + 2) % 4) as 0 | 1 | 2 | 3] : f;
    await page.mouse.click(ziel.x + ziel.b / 2, ziel.y + ziel.h / 2);
    await schritte(page, 2);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBe(18); // 9 × „gut“ (2 Punkte), dann 3 Leben weg
  expect(i.leben.anzahl).toBe(0);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Schnelltaste: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=schnelltaste&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await lesen(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
