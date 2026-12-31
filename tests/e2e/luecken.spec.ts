import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { BAHN_Y, STELLE_B } from '../../src/spiele/luecken/logik';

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
  spiel: { gewaehlt: number; sperre: number; stellen: { art: string; x: number; zustand: string }[] } | null;
};
const lesen = async (page: Page) => (await info(page)) as unknown as Info;

/** Spielt die Runde: löst jede offene Stelle nach ~0,25 s */
async function spielen(page: Page, loesen: (x: number) => Promise<void>): Promise<void> {
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 3000) {
    const s = (await lesen(page)).spiel;
    if (s && s.gewaehlt >= 0 && s.sperre <= 0) {
      await schritte(page, 12);
      await loesen(s.stellen[s.gewaehlt].x + STELLE_B / 2);
      await schritte(page, 1);
    } else await schritte(page, 3);
    n++;
  }
}

test('Lücken stopfen läuft in Echtzeit: Start, Bahn läuft', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=luecken&leer&seed=2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await lesen(page)).phase).toBe('spiel');
  await expect.poll(async () => (await lesen(page)).spiel?.gewaehlt ?? -1, { timeout: 5000 }).toBeGreaterThanOrEqual(0);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await lesen(page)).punkte).toBeGreaterThanOrEqual(1);
  expect(fehler).toEqual([]);
});

test('Lücken stopfen nur mit der Tastatur: alle Bahnen, Speicherstand, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=luecken&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  await spielen(page, () => page.keyboard.press('Space'));
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBe(36);
  expect(i.rundenDauer).toBeGreaterThan(20);
  expect(i.rundenDauer).toBeLessThan(40);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.luecken.runden).toBe(1);
  await schritte(page, 60);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Lücken stopfen nur mit der Maus: Stellen anklicken, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=luecken&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  await spielen(page, (x) => page.mouse.click(x, BAHN_Y - 30));
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBe(36);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Lücken stopfen: Demo-Spieler beendet die Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=luecken&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await lesen(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
