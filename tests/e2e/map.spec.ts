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

interface MapInfo {
  szene: string;
  figur: { ort: number; id: string | null; x: number; y: number };
  ziel: number;
  orte: { id: string; x: number; y: number; status: string }[];
  muenzen: number;
  level: number;
  flug: number;
  stand: { frei: string[]; muenzen: number; map: { ort: string | null } };
}
const mi = async (p: Page) => (await info(p)) as unknown as MapInfo;
const ort = (i: MapInfo, id: string) => i.orte.find((o) => o.id === id)!;

async function leeren(page: Page): Promise<void> {
  await oeffnen(page, '/', '?auswahl&standbild');
  await page.evaluate(() => localStorage.clear());
}

/** im Standbild-Modus laufen, bis die Figur steht */
async function bisDa(page: Page): Promise<void> {
  await bis(page, (i) => (i as unknown as MapInfo)?.ziel === -1 && (i as unknown as MapInfo)?.flug === 0, 400, 5);
}

test('Map ist die Startseite: zwei offene Spiele plus Schrank, Figur am ersten, keine Fehler', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await leeren(page);
  await oeffnen(page, '/', '?standbild');
  await schritte(page, 30);
  const i = await mi(page);
  expect(i.szene).toBe('map');
  expect(i.figur.id).toBe('stapeln');
  expect(i.orte.filter((o) => o.status === 'offen').map((o) => o.id)).toEqual(['stapeln', 'stopp', 'schrank']);
  expect(i.orte.length).toBeGreaterThanOrEqual(10);
  expect(ort(i, 'schnelltaste').status).toBe('zuWenigMuenzen');
  expect(ort(i, 'fangmich').status).toBe('levelZuNiedrig');
  // alte Auswahl gibt es weiter unter ?auswahl
  await oeffnen(page, '/', '?auswahl&standbild');
  expect(await page.evaluate(() => (window as unknown as { __mg: { info(): unknown } }).__mg.info())).toBeNull();
  expect(fehler).toEqual([]);
});

test('Map nur mit Tastatur: zu Stopp laufen, Spiel öffnen, „Zur Map“ kommt an Stopp zurück', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await leeren(page);
  await oeffnen(page, '/', '?standbild');
  await schritte(page, 30);
  await page.keyboard.press('ArrowRight');
  await schritte(page, 2);
  await bisDa(page);
  expect((await mi(page)).figur.id).toBe('stopp');
  await page.keyboard.press('Enter');
  await Promise.all([page.waitForURL(/spiel=stopp/), schritte(page, 60)]);
  // Spiel zu Ende spielen (Demo), dann „Zur Map“
  await oeffnen(page, '/', '?spiel=stopp&standbild&auto=demo');
  await schritte(page, 20);
  await page.keyboard.press('Enter');
  expect(await bis(page, (i) => i?.phase === 'ende', 6000, 30)).toBe(true);
  await schritte(page, 60);
  await page.keyboard.press('ArrowRight');
  await schritte(page, 2);
  await page.keyboard.press('Enter');
  await Promise.all([page.waitForURL((u) => !u.search.includes('spiel=')), schritte(page, 60)]);
  await page.waitForFunction(() => (window as unknown as { __mg?: { bereit: boolean } }).__mg?.bereit);
  const i = await mi(page);
  expect(i.szene).toBe('map');
  expect(i.figur.id).toBe('stopp');
  expect(i.muenzen).toBeGreaterThan(0);
  expect(fehler).toEqual([]);
});

test('Map mit Tastatur freischalten: ?muenzen und ?xp, Münzen fliegen, Ort offen, Spiel öffnet', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await leeren(page);
  await oeffnen(page, '/', '?standbild&muenzen=10&xp=40');
  expect(page.url()).not.toContain('muenzen');
  await schritte(page, 30);
  // zu Schnelltaste (2 Orte nach rechts)
  for (let k = 0; k < 2; k++) {
    await page.keyboard.press('ArrowRight');
    await schritte(page, 2);
    await bisDa(page);
  }
  let i = await mi(page);
  expect(i.figur.id).toBe('schnelltaste');
  expect(ort(i, 'schnelltaste').status).toBe('ja');
  await page.keyboard.press('Space');
  await schritte(page, 3);
  i = await mi(page);
  expect(i.flug).toBeGreaterThan(0);
  expect(i.muenzen).toBe(7);
  await bisDa(page);
  i = await mi(page);
  expect(ort(i, 'schnelltaste').status).toBe('offen');
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  expect(gespeichert.frei).toContain('schnelltaste');
  expect(gespeichert.muenzen).toBe(7);
  expect(gespeichert.version).toBe(3);
  await page.keyboard.press('Space');
  await Promise.all([page.waitForURL(/spiel=schnelltaste/), schritte(page, 60)]);
  expect(fehler).toEqual([]);
});

test('Map nur mit der Maus: gesperrten Ort anklicken, freischalten, offenen Ort öffnen', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await page.setViewportSize({ width: 640, height: 360 });
  await leeren(page);
  await oeffnen(page, '/', '?standbild&muenzen=4&xp=0');
  await schritte(page, 30);
  let i = await mi(page);
  const sch = ort(i, 'schnelltaste');
  // hinlaufen (Klick), dann Klick am Ort = freischalten
  await page.mouse.click(sch.x, sch.y);
  await schritte(page, 2);
  await bisDa(page);
  expect((await mi(page)).figur.id).toBe('schnelltaste');
  await page.mouse.click(sch.x, sch.y);
  await schritte(page, 2);
  await bisDa(page);
  i = await mi(page);
  expect(ort(i, 'schnelltaste').status).toBe('offen');
  expect(i.muenzen).toBe(1);
  // Fang mich braucht Level 2: Klick hin, Klick = gesperrt, bleibt zu
  const fm = ort(i, 'fangmich');
  await page.mouse.click(fm.x, fm.y);
  await schritte(page, 2);
  await bisDa(page);
  await page.mouse.click(fm.x, fm.y);
  await schritte(page, 10);
  i = await mi(page);
  expect(ort(i, 'fangmich').status).toBe('levelZuNiedrig');
  expect(i.muenzen).toBe(1);
  // zurück zu Stapeln (über den Weg) und öffnen
  const st = ort(i, 'stapeln');
  await page.mouse.click(st.x, st.y);
  await schritte(page, 2);
  await bisDa(page);
  expect((await mi(page)).figur.id).toBe('stapeln');
  await page.mouse.click(st.x, st.y);
  await Promise.all([page.waitForURL(/spiel=stapeln/), schritte(page, 60)]);
  expect(fehler).toEqual([]);
});

test('Map ?frei=alle: alles offen, geht mit ins Spiel und zurück', async ({ page }) => {
  const fehler = fehlerSammeln(page);
  await leeren(page);
  await oeffnen(page, '/', '?standbild&frei=alle');
  await schritte(page, 20);
  const i = await mi(page);
  expect(i.orte.every((o) => o.status === 'offen')).toBe(true);
  expect(i.stand.frei).toEqual(['stapeln', 'stopp']);
  await page.keyboard.press('Enter');
  await Promise.all([page.waitForURL(/spiel=stapeln.*frei=alle/), schritte(page, 60)]);
  expect(fehler).toEqual([]);
});
