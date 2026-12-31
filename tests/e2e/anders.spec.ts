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

type Info = {
  phase: string;
  punkte: number;
  rundenDauer: number;
  sterne: number;
  spiel: {
    runde: number;
    phase: string;
    anders: number;
    rahmen: number;
    spalten: number;
    orte: { x: number; y: number }[];
    ergebnisse: number[];
  } | null;
};
const lesen = async (page: Page) => (await info(page)) as unknown as Info;

async function aufSuche(page: Page): Promise<Info['spiel']> {
  for (let i = 0; i < 300; i++) {
    const s = (await lesen(page)).spiel;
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
  await expect.poll(async () => (await lesen(page)).spiel?.phase, { timeout: 5000 }).toBe('suchen');
  const s = (await lesen(page)).spiel!;
  const o = s.orte[s.anders];
  await page.mouse.click(o.x, o.y);
  await expect.poll(async () => (await lesen(page)).punkte).toBeGreaterThanOrEqual(1);
  expect(fehler).toEqual([]);
});

test('Das Andere nur mit der Tastatur: Rahmen mit Pfeilen/WASD, 10 Runden, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=anders&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 20) {
    const s = await aufSuche(page);
    if (!s || s.phase !== 'suchen') break;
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
    expect((await lesen(page)).spiel!.rahmen).toBe(s.anders);
    await page.keyboard.press('Space');
    await schritte(page, 60);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBe(30);
  expect(i.rundenDauer).toBeGreaterThan(10);
  expect(i.rundenDauer).toBeLessThan(60);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.anders.runden).toBe(1);
  await schritte(page, 60);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Das Andere nur mit der Maus: Fehlklick kostet, Treffer zählt, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=anders&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 20) {
    const s = await aufSuche(page);
    if (!s || s.phase !== 'suchen') break;
    if (n === 0) {
      // erst daneben (falsche Form), dann richtig
      const falsch = s.orte[(s.anders + 1) % s.orte.length];
      await page.mouse.click(falsch.x, falsch.y);
      await schritte(page, 30);
    }
    const o = s.orte[s.anders];
    await page.mouse.click(o.x, o.y);
    await schritte(page, 60);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  // erste Runde mit einem Fehlgriff: 2 statt 3
  expect(i.punkte).toBe(29);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Das Andere: Demo-Spieler beendet die Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=anders&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await lesen(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
