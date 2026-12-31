import { expect, type Page, test } from '@playwright/test';
import { bis, info, oeffnen, schritte } from '../../pruefung/browser';
import { bisEsWirkt, echtzeitStart } from './hilfen';
import { SPIELER, SPIELER_Y, SPUREN, STEIN } from '../../src/spiele/ausweichen/logik';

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
  spiel: { spur: number; steine: { spur: number; y: number }[]; treffer: number; vorbei: number } | null;
}
const ai = async (p: Page) => (await info(p)) as unknown as AInfo;

/** welche Spur soll der Spieler nehmen? (frei und ohne Stein auf Höhe dazwischen), sonst null */
function wohin(s: NonNullable<AInfo['spiel']>): number | null {
  const gefahr = (sp: number, sicht: number) =>
    s.steine.some((st) => st.spur === sp && st.y + STEIN / 2 > SPIELER_Y - sicht && st.y - STEIN / 2 < SPIELER_Y + SPIELER);
  if (!gefahr(s.spur, 170)) return null;
  const frei = [0, 1, 2].filter((sp) => !gefahr(sp, 170)).sort((a, b) => Math.abs(a - s.spur) - Math.abs(b - s.spur));
  if (!frei.length) return null;
  const d = Math.sign(frei[0] - s.spur);
  return gefahr(s.spur + d, 10) ? null : frei[0];
}

test('Ausweichen in Echtzeit: Start, Pfeil wechselt die Spur', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=ausweichen&leer&seed=2');
  await echtzeitStart(page);
  await bisEsWirkt(() => page.keyboard.press('ArrowRight'), async () => (await ai(page)).spiel?.spur === 2);
  await bisEsWirkt(() => page.keyboard.press('KeyA'), async () => (await ai(page)).spiel?.spur === 1);
  expect(fehler).toEqual([]);
});

test('Ausweichen nur mit Tastatur: 20 s ausweichen ohne Treffer, dann stehen bleiben bis zum Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=ausweichen&standbild&seed=3');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  let n = 0;
  while ((await ai(page)).phase === 'spiel' && (await ai(page)).rundenDauer < 20 && n < 3000) {
    const s = (await ai(page)).spiel!;
    const ziel = wohin(s);
    if (ziel !== null) await page.keyboard.press(ziel > s.spur ? 'ArrowRight' : 'ArrowLeft');
    await schritte(page, 1);
    n++;
  }
  const mitte = await ai(page);
  expect(mitte.spiel!.treffer).toBe(0);
  expect(mitte.leben!.anzahl).toBe(3);
  expect(mitte.punkte).toBeGreaterThan(15);
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await ai(page);
  expect(i.spiel!.treffer).toBe(3);
  expect(i.sterne).toBeGreaterThanOrEqual(1);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.ausweichen.runden).toBe(1);
  expect(fehler).toEqual([]);
});

test('Ausweichen nur mit der Maus: Spur anklicken, Treffer, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=ausweichen&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await ai(page)).phase).toBe('spiel');
  let n = 0;
  while ((await ai(page)).phase === 'spiel' && n < 3000) {
    const i = await ai(page);
    const s = i.spiel!;
    // erste 10 s ausweichen, danach stehen bleiben (Treffer prüfen)
    const ziel = i.rundenDauer < 10 ? wohin(s) : null;
    if (ziel !== null) await page.mouse.click(SPUREN[ziel], 200);
    await schritte(page, 1);
    n++;
  }
  await bis(page, (i) => i?.phase === 'ende', 200, 5);
  const i = await ai(page);
  expect(i.phase).toBe('ende');
  expect(i.spiel!.treffer).toBe(3);
  expect(i.spiel!.vorbei).toBeGreaterThan(10);
  expect(i.leben!.anzahl).toBe(0);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const j = await ai(page);
  expect(j.phase).toBe('spiel');
  expect(j.punkte).toBe(0);
  expect(fehler).toEqual([]);
});

test('Ausweichen: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=ausweichen&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await ai(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
