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

interface FInfo {
  phase: string;
  leben: { anzahl: number; max: number } | null;
  punkte: number;
  rundenDauer: number;
  sterne: number | null;
  spiel: { block: { x: number; y: number }; kreuz: { x: number; y: number }; fangbar: boolean; treffer: number; fehl: number } | null;
}
const fi = async (p: Page) => (await info(p)) as unknown as FInfo;

test('Fang mich in Echtzeit: Start mit Leertaste, Fadenkreuz folgt den Pfeilen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=fangmich&leer&seed=2');
  expect((await fi(page)).phase).toBe('titel');
  await echtzeitStart(page);
  // auf Zustand warten statt festes Zeitfenster (unter Last laufen weniger Bilder pro Sekunde)
  await expect.poll(async () => (await fi(page)).spiel?.kreuz.x ?? null).not.toBeNull();
  // Richtung nach Lage wählen: das Fadenkreuz kann schon am Rand stehen (z. B. wenn der Zeiger beim Start links war)
  const x0 = (await fi(page)).spiel!.kreuz.x;
  const taste = x0 > 320 ? 'ArrowLeft' : 'ArrowRight';
  await page.keyboard.down(taste);
  await expect
    .poll(async () => Math.abs((await fi(page)).spiel!.kreuz.x - x0), { timeout: 10_000 })
    .toBeGreaterThan(40);
  await page.keyboard.up(taste);
  expect(fehler).toEqual([]);
});

test('Fang mich nur mit Tastatur: 20 s fangen ohne Leben zu verlieren, dann entwischen lassen bis zum Ende', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=fangmich&standbild&seed=3');
  await page.evaluate(() => localStorage.clear());
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  await schritte(page, 50);
  expect((await fi(page)).phase).toBe('spiel');
  const gehalten = new Set<string>();
  const halten = async (taste: string, an: boolean) => {
    if (an && !gehalten.has(taste)) await page.keyboard.down(taste);
    if (!an && gehalten.has(taste)) await page.keyboard.up(taste);
    if (an) gehalten.add(taste);
    else gehalten.delete(taste);
  };
  let n = 0;
  while ((await fi(page)).phase === 'spiel' && (await fi(page)).rundenDauer < 20 && n < 2000) {
    const s = (await fi(page)).spiel!;
    const dx = s.block.x - s.kreuz.x;
    const dy = s.block.y - s.kreuz.y;
    await halten('ArrowRight', dx > 10);
    await halten('ArrowLeft', dx < -10);
    await halten('ArrowDown', dy > 10);
    await halten('ArrowUp', dy < -10);
    if (s.fangbar && Math.abs(dx) < 14 && Math.abs(dy) < 14) await page.keyboard.press('Space');
    await schritte(page, 2);
    n++;
  }
  for (const t of [...gehalten]) await page.keyboard.up(t);
  const mitte = await fi(page);
  expect(mitte.spiel!.treffer).toBeGreaterThanOrEqual(8);
  expect(mitte.leben!.anzahl).toBe(3);
  // nichts mehr tun: Blöcke entwischen, die Leben gehen aus
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await fi(page);
  expect(i.rundenDauer).toBeGreaterThan(25);
  expect(i.punkte).toBeGreaterThan(0);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.spiele.fangmich.runden).toBe(1);
  expect(fehler).toEqual([]);
});

test('Fang mich nur mit der Maus: Start, Fänge, daneben (kein Leben), Ende, „Nochmal“', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await oeffnen(page, '/', '?spiel=fangmich&standbild&seed=5&leer');
  await schritte(page, 20);
  await page.mouse.click(320, 180);
  await schritte(page, 50);
  expect((await fi(page)).phase).toBe('spiel');
  // einmal daneben
  const s0 = (await fi(page)).spiel!;
  await page.mouse.click(s0.block.x > 320 ? 60 : 580, s0.block.y > 200 ? 80 : 320);
  await schritte(page, 1);
  expect((await fi(page)).spiel!.fehl).toBe(1);
  let n = 0;
  while ((await fi(page)).phase === 'spiel' && (await fi(page)).rundenDauer < 15 && n < 400) {
    await schritte(page, 25);
    const s = (await fi(page)).spiel;
    if (s?.fangbar) await page.mouse.click(s.block.x, s.block.y);
    n++;
  }
  expect((await fi(page)).leben!.anzahl).toBe(3);
  expect(await bis(page, (i) => i?.phase === 'ende', 3000, 10)).toBe(true);
  const i = await fi(page);
  expect(i.spiel!.treffer).toBeGreaterThanOrEqual(8);
  await schritte(page, 60);
  await page.mouse.click(240, 290);
  await schritte(page, 50);
  const j = await fi(page);
  expect(j.phase).toBe('spiel');
  expect(j.punkte).toBe(0);
  expect(fehler).toEqual([]);
});

test('Fang mich: Demo-Spieler beendet eine Runde mit Sternen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await oeffnen(page, '/', '?spiel=fangmich&standbild&seed=1&leer&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  expect((await fi(page)).sterne).toBeGreaterThanOrEqual(2);
  expect(fehler).toEqual([]);
});
