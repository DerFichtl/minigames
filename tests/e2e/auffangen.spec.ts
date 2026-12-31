import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { echtzeitStart } from './hilfen';

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

interface AInfo {
  phase: string;
  leben: { anzahl: number; max: number } | null;
  punkte: number;
  rundenDauer: number;
  sterne: number | null;
  fortschritt: [number, number] | null;
  spiel: { balkenX: number; kugeln: { x: number; y: number }[]; gefangen: number; fehl: number; erledigt: number } | null;
}
const ai = async (p: Page) => (await info(p)) as unknown as AInfo;
const unterste = (s: NonNullable<AInfo['spiel']>) => [...s.kugeln].sort((a, b) => b.y - a.y)[0];

test('Auffangen in Echtzeit: Start, Pfeil fährt den Balken', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=auffangen&leer&seed=2');
  await echtzeitStart(page);
  await page.keyboard.down('ArrowRight');
  await expect.poll(async () => (await ai(page)).spiel!.balkenX, { timeout: 10_000 }).toBeGreaterThan(380);
  await page.keyboard.up('ArrowRight');
  expect(fehler).toEqual([]);
});

test('Auffangen nur mit Tastatur: 20 s alles fangen, dann stehen bleiben bis zum Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=auffangen&standbild&seed=3');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  let gehalten: string | null = null;
  let n = 0;
  while ((await ai(page)).phase === 'spiel' && (await ai(page)).rundenDauer < 20 && n < 3000) {
    const s = (await ai(page)).spiel!;
    const k = unterste(s);
    const d = k ? k.x - s.balkenX : 0;
    const taste = Math.abs(d) > 8 ? (d > 0 ? 'ArrowRight' : 'ArrowLeft') : null;
    if (taste !== gehalten) {
      if (gehalten) await page.keyboard.up(gehalten);
      if (taste) await page.keyboard.down(taste);
      gehalten = taste;
    }
    await schritte(page, 1);
    n++;
  }
  if (gehalten) await page.keyboard.up(gehalten);
  const mitte = await ai(page);
  expect(mitte.spiel!.gefangen).toBeGreaterThanOrEqual(12);
  expect(mitte.spiel!.fehl).toBe(0);
  expect(mitte.leben!.anzahl).toBe(3);
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await ai(page);
  expect(i.rundenDauer).toBeGreaterThan(20);
  expect(i.sterne).toBeGreaterThanOrEqual(1);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.auffangen.runden).toBe(1);
  expect(fehler).toEqual([]);
});

test('Auffangen nur mit der Maus: Balken folgt, verpasste zählen, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=auffangen&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await ai(page)).phase).toBe('spiel');
  let n = 0;
  while ((await ai(page)).phase === 'spiel' && n < 3000) {
    const i = await ai(page);
    const k = unterste(i.spiel!);
    // jede 4. Kugel absichtlich verpassen (Maus auf die andere Seite)
    if (k) await page.mouse.move(i.spiel!.erledigt % 4 === 3 ? (k.x > 320 ? 60 : 580) : k.x, 200);
    await schritte(page, 2);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 200, 5);
  const i = await ai(page);
  expect(i.phase).toBe('ende');
  expect(i.spiel!.fehl).toBeGreaterThanOrEqual(3);
  expect(i.spiel!.gefangen).toBeGreaterThanOrEqual(6);
  expect(i.leben!.anzahl).toBe(0);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const j = await ai(page);
  expect(j.phase).toBe('spiel');
  expect(j.punkte).toBe(0);
  expect(j.leben!.anzahl).toBe(3);
  expect(fehler).toEqual([]);
});

test('Auffangen: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=auffangen&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await ai(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
