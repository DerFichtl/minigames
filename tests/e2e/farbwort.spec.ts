import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';
import { feldMitte } from '../../src/spiele/farbwort/logik';

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

interface FInfo {
  phase: string;
  leben: { anzahl: number; max: number } | null;
  punkte: number;
  rundenDauer: number;
  sterne: number | null;
  spiel: {
    phase: string;
    nr: number;
    auswahl: number;
    richtigAnz: number;
    fehl: number;
    aufgabe: { richtig: number; alter: number; farbe: string; form: string } | null;
  } | null;
}
const fi = async (p: Page) => (await info(p)) as unknown as FInfo;

test('Gleiche Farbe in Echtzeit: Start, Zifferntaste wählt richtig', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=farbwort&leer&seed=2');
  await echtzeitStart(page);
  // richtige Zifferntaste für die gerade sichtbare Aufgabe, bis eine Antwort als richtig zählt
  await bisEsWirkt(
    async () => {
      await expect.poll(async () => (await fi(page)).spiel?.phase, { timeout: 10_000 }).toBe('aufgabe');
      const r = (await fi(page)).spiel?.aufgabe?.richtig;
      if (r !== undefined) await page.keyboard.press(`Digit${r + 1}`);
    },
    async () => ((await fi(page)).spiel?.richtigAnz ?? 0) >= 1,
  );
  expect(fehler).toEqual([]);
});

test('Gleiche Farbe nur mit Tastatur: Ziffern und Pfeile 20 s ohne Fehler, dann nichts tun bis zum Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=farbwort&standbild&seed=3');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 30);
  expect((await fi(page)).phase).toBe('spiel');
  let n = 0;
  let art = 0;
  const formen = new Set<string>();
  while ((await fi(page)).phase === 'spiel' && (await fi(page)).rundenDauer < 20 && n < 800) {
    const s = (await fi(page)).spiel!;
    if (s.phase === 'aufgabe' && s.aufgabe && s.aufgabe.alter > 0.4) {
      formen.add(s.aufgabe.form);
      const f = s.aufgabe.richtig;
      if (art % 2 === 0) await page.keyboard.press(`Digit${f + 1}`);
      else {
        let a = s.auswahl;
        while (a !== f) {
          await page.keyboard.press(f > a ? 'ArrowRight' : 'ArrowLeft');
          await schritte(page, 1);
          a = (await fi(page)).spiel!.auswahl;
        }
        await page.keyboard.press('Space');
      }
      art++;
    }
    await schritte(page, 3);
    n++;
  }
  const mitte = await fi(page);
  expect(mitte.spiel!.richtigAnz).toBeGreaterThanOrEqual(10);
  expect(mitte.spiel!.fehl).toBe(0);
  expect(mitte.leben!.anzahl).toBe(3);
  expect(formen.size).toBeGreaterThan(1);
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await fi(page);
  expect(i.spiel!.fehl).toBe(3);
  expect(i.sterne).toBeGreaterThanOrEqual(1);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.farbwort.runden).toBe(1);
  expect(fehler).toEqual([]);
});

test('Gleiche Farbe nur mit der Maus: falsch und Ablauf kosten Leben, Treffer, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=farbwort&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 30);
  expect((await fi(page)).phase).toBe('spiel');
  let n = 0;
  while ((await fi(page)).phase === 'spiel' && n < 800) {
    const s = (await fi(page)).spiel!;
    if (s.phase === 'aufgabe' && s.aufgabe && s.aufgabe.alter > 0.4) {
      // Aufgabe 1: falsche Farbe; jede 5.: ablaufen lassen; sonst richtig
      if (s.nr === 1) {
        const m = feldMitte((s.aufgabe.richtig + 1) % 4);
        await page.mouse.click(m.x, m.y);
      } else if (s.nr % 5 !== 0) {
        const m = feldMitte(s.aufgabe.richtig);
        await page.mouse.click(m.x, m.y);
      }
    }
    await schritte(page, 3);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 200, 5);
  const i = await fi(page);
  expect(i.phase).toBe('ende');
  // Aufgabe 1 falsch, jede 5. abgelaufen: das dritte Leben ist bei Aufgabe 10 weg
  expect(i.spiel!.fehl).toBe(3);
  expect(i.spiel!.richtigAnz).toBe(7);
  expect(i.leben!.anzahl).toBe(0);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const j = await fi(page);
  expect(j.phase).toBe('spiel');
  expect(j.punkte).toBe(0);
  expect(fehler).toEqual([]);
});

test('Gleiche Farbe: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=farbwort&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await fi(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
