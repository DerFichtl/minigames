import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

type Info = { phase: string; punkte: number; rundenDauer: number; sterne: number; fortschritt: [number, number] };
const lesen = async (page: Page) => (await info(page)) as unknown as Info;

test('Stopp! läuft in Echtzeit: Leertaste startet, Enter hält einen Block an', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stopp&leer&seed=2');
  expect((await lesen(page)).phase).toBe('titel');
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await expect.poll(async () => (await lesen(page)).phase).toBe('spiel');
  await page.waitForTimeout(900);
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await lesen(page)).fortschritt[0], { timeout: 5000 }).toBe(1);
  expect(fehler).toEqual([]);
});

test('Stopp! nur mit der Tastatur bis zum Ende, Speicherstand wird geschrieben', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stopp&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 300) {
    await page.keyboard.press('Space');
    await schritte(page, 25);
    n++;
  }
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.rundenDauer).toBeGreaterThan(10);
  expect(i.rundenDauer).toBeLessThan(60);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.stopp.runden).toBe(1);
  expect(gespeichert.xp).toBe(5 + 5 * i.sterne);
  // Ende-Tafel mit der Tastatur: „Nochmal“
  await schritte(page, 60);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Stopp! nur mit der Maus: Start, Stopps, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=stopp&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 300) {
    await page.mouse.click(320, 180);
    await schritte(page, 25);
    n++;
  }
  expect((await lesen(page)).phase).toBe('ende');
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const i = await lesen(page);
  expect(i.phase).toBe('spiel');
  expect(i.fortschritt[0]).toBe(0);
  expect(fehler).toEqual([]);
});

test('Stopp!: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stopp&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await lesen(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
