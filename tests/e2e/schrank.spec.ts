import { expect, type Page, test } from '@playwright/test';
import { info, oeffnen, schritte } from '../../pruefung/browser';

interface SchrankInfo {
  phase: string;
  reiter: string;
  zeile: number;
  spalte: number;
  farbplatz: string;
  muenzen: number;
  gekauft: string[];
  angezogen: Record<string, string>;
}
const si = async (p: Page) => (await info(p)) as unknown as SchrankInfo;

function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

/** Stand mit Münzen anlegen (über die Map-Testhilfe), dann den Schrank öffnen */
async function schrankMit(page: Page, muenzen: number): Promise<void> {
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?auswahl&standbild');
  await page.evaluate(() => localStorage.clear());
  await oeffnen(page, '/', `?standbild&muenzen=${muenzen}`);
  await schritte(page, 5);
  await oeffnen(page, '/', '?schrank&standbild');
  await schritte(page, 40);
}

async function taste(page: Page, k: string, n = 1): Promise<void> {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(k);
    await schritte(page, 2);
  }
}

test('Schrank nur mit Tastatur: Kappe kaufen, Körper violett, gilt auf der Map', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await schrankMit(page, 20);
  let i = await si(page);
  expect(i.phase).toBe('schrank');
  expect(i.reiter).toBe('kopf');
  expect(i.muenzen).toBe(20);
  await taste(page, 'ArrowRight');
  await taste(page, 'Space');
  await schritte(page, 40);
  i = await si(page);
  expect(i.muenzen).toBe(17);
  expect(i.gekauft).toEqual(['kopf:kappe']);
  expect(i.angezogen.kopf).toBe('kappe');
  // Reiter Farbe, Körper, Violett
  await taste(page, 'ArrowUp');
  await taste(page, 'ArrowRight', 3);
  expect((await si(page)).reiter).toBe('farben');
  await taste(page, 'ArrowDown');
  await taste(page, 'Space');
  expect((await si(page)).farbplatz).toBe('koerper');
  await taste(page, 'ArrowDown');
  await taste(page, 'ArrowRight', 2);
  await taste(page, 'Space');
  i = await si(page);
  expect(i.angezogen.koerper).toBe('violett');
  expect(i.muenzen).toBe(15);
  // nochmal anziehen kostet nichts
  await taste(page, 'ArrowLeft');
  await taste(page, 'Space');
  await taste(page, 'ArrowRight');
  await taste(page, 'Space');
  expect((await si(page)).muenzen).toBe(15);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.figur.angezogen).toMatchObject({ kopf: 'kappe', koerper: 'violett' });
  // Esc = zurück zur Map
  await page.keyboard.press('Escape');
  await Promise.all([page.waitForURL((u) => !u.search.includes('schrank')), schritte(page, 60)]);
  expect(fehler).toEqual([]);
});

test('Schrank mit der Maus: Visier kaufen, zu teuer und Krone gesperrt, „Zur Map“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await schrankMit(page, 8);
  // Reiter „Auge“ (zweiter), dann Visier (fünfte Kachel)
  await page.mouse.click(256 + 72 + 34, 66 + 15);
  await schritte(page, 2);
  expect((await si(page)).reiter).toBe('auge');
  await page.mouse.click(260 + 4 * 72 + 33, 110 + 29);
  await schritte(page, 30);
  let i = await si(page);
  expect(i.angezogen.auge).toBe('visier');
  expect(i.muenzen).toBe(2);
  // Hose (4) ist zu teuer: nichts passiert
  await page.mouse.click(256 + 2 * 72 + 34, 66 + 15);
  await schritte(page, 2);
  await page.mouse.click(260 + 72 + 33, 110 + 29);
  await schritte(page, 5);
  i = await si(page);
  expect(i.angezogen.hose).toBe('keine');
  expect(i.muenzen).toBe(2);
  // Krone gesperrt
  await page.mouse.click(256 + 34, 66 + 15);
  await schritte(page, 2);
  await page.mouse.click(260 + 4 * 72 + 33, 110 + 29);
  await schritte(page, 5);
  expect((await si(page)).angezogen.kopf).toBe('keine');
  await page.mouse.click(256 + 60, 308 + 17);
  await Promise.all([page.waitForURL((u) => !u.search.includes('schrank')), schritte(page, 60)]);
  expect(fehler).toEqual([]);
});

test('Map: Schrank ist ein eigener Ort und immer offen', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?auswahl&standbild');
  await page.evaluate(() => localStorage.clear());
  await oeffnen(page, '/', '?standbild');
  await schritte(page, 20);
  const i = (await info(page)) as unknown as { orte: { id: string; x: number; y: number; status: string }[] };
  const s = i.orte.find((o) => o.id === 'schrank')!;
  expect(s.status).toBe('offen');
});
