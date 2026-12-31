import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';
import { feldMitte } from '../../src/spiele/merken/logik';

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

interface MInfo {
  phase: string;
  punkte: number;
  rundenDauer: number;
  sterne: number | null;
  fortschritt: [number, number] | null;
  leben: { anzahl: number; max: number; geschuetzt: boolean };
  spiel: {
    phase: string;
    folge: number[];
    pos: number;
    nr: number;
    geschafft: number;
    fehl: number;
    auswahl: number;
  } | null;
}
const mi = async (p: Page) => (await info(p)) as unknown as MInfo;

test('Merken in Echtzeit: Start, Folge per Zifferntasten', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=merken&leer&seed=2');
  await echtzeitStart(page);
  await expect.poll(async () => (await mi(page)).spiel?.phase, { timeout: 8000 }).toBe('eingabe');
  // je Feld: Ziffer drücken, bis die Eingabe weiterrückt (bei wenigen Bildern pro Sekunde könnten zwei Drücke in einen Schritt fallen)
  const folge = (await mi(page)).spiel!.folge;
  for (let k = 0; k < folge.length; k++) {
    await bisEsWirkt(
      () => page.keyboard.press(`Digit${folge[k] + 1}`),
      async () => {
        const s = (await mi(page)).spiel!;
        return s.pos > k || s.geschafft >= 1;
      },
    );
  }
  await expect.poll(async () => (await mi(page)).spiel?.geschafft).toBe(1);
  expect((await mi(page)).punkte).toBe(3);
  expect(fehler).toEqual([]);
});

test('Merken nur mit Tastatur: Ziffern, Ziffernblock und Pfeile; ab Länge 7 falsch, 3 Leben weg, Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=merken&standbild&seed=3');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await mi(page)).phase).toBe('spiel');
  const block = [7, 8, 9, 4, 5, 6, 1, 2, 3];
  let n = 0;
  let art = 0;
  while ((await mi(page)).phase === 'spiel' && n < 2000) {
    const s = (await mi(page)).spiel!;
    if (s.phase === 'eingabe') {
      // bis Länge 6 richtig (3+4+5+6 = 18 Punkte), ab Länge 7 ein falsches Feld
      const f = s.folge.length >= 7 ? (s.folge[s.pos] + 1) % 9 : s.folge[s.pos];
      if (art % 3 === 0) await page.keyboard.press(`Digit${f + 1}`);
      else if (art % 3 === 1) await page.keyboard.press(`Numpad${block[f]}`);
      else {
        let a = s.auswahl;
        while (a !== f) {
          const dx = (f % 3) - (a % 3);
          const dy = Math.floor(f / 3) - Math.floor(a / 3);
          await page.keyboard.press(dx > 0 ? 'ArrowRight' : dx < 0 ? 'ArrowLeft' : dy > 0 ? 'ArrowDown' : 'ArrowUp');
          await schritte(page, 1);
          a = (await mi(page)).spiel!.auswahl;
        }
        await page.keyboard.press('Space');
      }
      art++;
      await schritte(page, 2);
    } else await schritte(page, 6);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 200, 5);
  const i = await mi(page);
  expect(i.phase).toBe('ende');
  expect(i.spiel!.geschafft).toBe(4);
  expect(i.spiel!.fehl).toBe(3);
  expect(i.leben.anzahl).toBe(0);
  expect(i.punkte).toBe(18);
  expect(i.rundenDauer).toBeGreaterThan(20);
  expect(i.rundenDauer).toBeLessThan(60);
  expect(i.sterne).toBe(1);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.merken.runden).toBe(1);
  expect(fehler).toEqual([]);
});

test('Merken nur mit der Maus: Folge richtig, dann drei Fehler, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=merken&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await mi(page)).phase).toBe('spiel');
  let n = 0;
  while ((await mi(page)).phase === 'spiel' && n < 1000) {
    const s = (await mi(page)).spiel!;
    if (s.phase === 'eingabe') {
      // erste Folge richtig, danach immer daneben
      const richtig = s.folge[s.pos];
      const m = feldMitte(s.nr === 1 ? richtig : (richtig + 4) % 9);
      await page.mouse.click(m.x, m.y);
      await schritte(page, 2);
    } else await schritte(page, 6);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 200, 5);
  const i = await mi(page);
  expect(i.phase).toBe('ende');
  expect(i.spiel!.geschafft).toBe(1);
  expect(i.spiel!.fehl).toBe(3);
  expect(i.leben.anzahl).toBe(0);
  expect(i.punkte).toBe(3);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const j = await mi(page);
  expect(j.phase).toBe('spiel');
  expect(j.punkte).toBe(0);
  expect(j.leben.anzahl).toBe(3);
  expect(fehler).toEqual([]);
});

test('Merken: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=merken&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await mi(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
