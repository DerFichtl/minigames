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

test('Stapeln läuft in Echtzeit: Leertaste startet, Block fällt', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stapeln&leer&seed=2');
  expect((await info(page))?.phase).toBe('titel');
  await echtzeitStart(page);
  // Enter, bis ein Block gefallen ist (Drücke während Blende oder Einflug werden verschluckt)
  await bisEsWirkt(
    () => page.keyboard.press('Enter'),
    async () => {
      const sp = ((await info(page)) as unknown as { spiel: { gelandet: number; fehl: number } | null } | null)?.spiel;
      return (sp?.gelandet ?? 0) + (sp?.fehl ?? 0) >= 1;
    },
  );
  // Pause mit P, weiter mit Leertaste
  await page.keyboard.press('KeyP');
  await expect.poll(async () => (await info(page))?.phase).toBe('pause');
  await bisEsWirkt(
    () => page.keyboard.press('Space'),
    async () => (await info(page))?.phase === 'spiel',
  );
  expect(fehler).toEqual([]);
});

test('Stapeln mit Tastatur bis zum Rundenende, Speicherstand wird geschrieben', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stapeln&standbild&seed=4');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Space');
  await schritte(page, 50);
  expect((await info(page))?.phase).toBe('spiel');
  // alle halbe Sekunde Leertaste, bis die Runde vorbei ist
  let n = 0;
  while ((await info(page))?.phase === 'spiel' && n < 200) {
    await page.keyboard.press('Space');
    await schritte(page, 30);
    n++;
  }
  const i = (await info(page)) as unknown as { phase: string; rundenDauer: number; sterne: number; leben: { anzahl: number } };
  expect(i.phase).toBe('ende');
  expect(i.leben.anzahl).toBe(0);
  expect(i.rundenDauer).toBeGreaterThan(5);
  expect(i.rundenDauer).toBeLessThan(120);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.version).toBe(2);
  expect(gespeichert.spiele.stapeln.runden).toBe(1);
  expect(gespeichert.xp).toBe(5 + 5 * i.sterne);
  expect(fehler).toEqual([]);
});

test('Stapeln nur mit der Maus: Start, Würfe, Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=stapeln&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await info(page))?.phase).toBe('spiel');
  let n = 0;
  while ((await info(page))?.phase === 'spiel' && n < 200) {
    await page.mouse.click(100, 100);
    await schritte(page, 30);
    n++;
  }
  expect((await info(page))?.phase).toBe('ende');
  await schritte(page, 60);
  // Knopf „Nochmal“ (Bühne 170–310 × 270–310)
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const i = (await info(page)) as unknown as { phase: string; punkte: number; leben: { anzahl: number } };
  expect(i.phase).toBe('spiel');
  expect(i.punkte).toBe(0);
  expect(i.leben.anzahl).toBe(3);
  expect(fehler).toEqual([]);
});

test('Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=stapeln&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  const i = (await info(page)) as unknown as { sterne: number };
  expect(i.sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});

test('Musterszene und Auswahl laden ohne Fehler', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?muster');
  await page.waitForTimeout(1500);
  await oeffnen(page, '/', '?auswahl');
  await page.keyboard.press('Enter');
  await page.waitForURL(/spiel=stapeln/);
  expect(fehler).toEqual([]);
});
