import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';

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
  spiel: { frei: number; fehl: number; amBoden: boolean; naechster: { abstand: number; b: number } | null } | null;
};
const lesen = async (page: Page) => (await info(page)) as unknown as Info;

/** Spielt mit einer Eingabe-Art: springt, wenn das nächste Hindernis nah ist (Taste halten = großer Sprung) */
async function spielen(page: Page, druecken: () => Promise<void>, loslassen: () => Promise<void>): Promise<void> {
  let n = 0;
  while ((await lesen(page)).phase === 'spiel' && n < 4000) {
    const s = (await lesen(page)).spiel;
    const a = s?.naechster;
    if (s?.amBoden && a && a.abstand < 60 - a.b / 4 && a.abstand > 20 - a.b / 4) {
      await druecken();
      await schritte(page, 24);
      await loslassen();
    } else await schritte(page, 2);
    n++;
  }
}

test('Springen läuft in Echtzeit: Leertaste startet und springt', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=springen&leer&seed=2');
  await echtzeitStart(page);
  // Leertaste drücken und halten, bis der Läufer abhebt (loslassen und neu drücken, falls verschluckt)
  await bisEsWirkt(
    async () => {
      await page.keyboard.up('Space');
      await page.keyboard.down('Space');
    },
    async () => (await lesen(page)).spiel?.amBoden === false,
  );
  await page.keyboard.up('Space');
  expect(fehler).toEqual([]);
});

test('Springen nur mit der Tastatur: ganze Strecke, Ziel, Speicherstand', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=springen&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  await spielen(
    page,
    () => page.keyboard.down('Space'),
    () => page.keyboard.up('Space'),
  );
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBeGreaterThanOrEqual(19);
  expect(i.rundenDauer).toBeGreaterThan(25);
  expect(i.rundenDauer).toBeLessThan(40);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.springen.runden).toBe(1);
  await schritte(page, 60);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Springen nur mit der Maus: Klick = Sprung, Ziel, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=springen&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  await page.mouse.move(320, 180);
  await spielen(
    page,
    () => page.mouse.down(),
    () => page.mouse.up(),
  );
  await bis(page, (i) => i?.phase === 'ende', 600, 10);
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.punkte).toBeGreaterThanOrEqual(19);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  expect((await lesen(page)).phase).toBe('spiel');
  expect(fehler).toEqual([]);
});

test('Springen: Demo-Spieler kommt mit Sternen ins Ziel', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=springen&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await lesen(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
