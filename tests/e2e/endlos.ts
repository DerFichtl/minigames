import { expect, type Page } from '@playwright/test';
import { bis, info, schritte } from '../../pruefung/browser';

/** Hilfen für die endlosen Spiele (T-104): Leben lesen, Ende abwarten, Speicherstand prüfen. */

export function fehlerSammeln(page: Page): string[] {
  const f: string[] = [];
  page.on('pageerror', (e) => f.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') f.push(m.text());
  });
  return f;
}

export type HuellenInfo<S> = {
  phase: string;
  punkte: number;
  rundenDauer: number;
  sterne: number;
  gesammelt?: number;
  leben: { anzahl: number; max: number; geschuetzt: boolean };
  spiel: S | null;
};

export async function lesen<S = Record<string, unknown>>(page: Page): Promise<HuellenInfo<S>> {
  return (await info(page)) as unknown as HuellenInfo<S>;
}

/** ohne Eingabe weiterlaufen lassen, bis die Leben weg sind und die Ende-Tafel da ist (höchstens 200 s) */
export async function nichtsTunBisEnde(page: Page): Promise<void> {
  expect(await bis(page, (i) => i?.phase === 'ende', 60 * 200, 30)).toBe(true);
}

/** Ende-Tafel: Speicherstand prüfen, dann „Nochmal“ mit Enter oder Klick */
export async function endePruefenUndNochmal(page: Page, id: string, mitMaus: boolean): Promise<void> {
  const i = await lesen(page);
  expect(i.phase).toBe('ende');
  expect(i.leben.anzahl).toBe(0);
  const gespeichert = await page.evaluate(() => JSON.parse(localStorage.getItem('minigames.v1') ?? 'null'));
  if (gespeichert) expect(gespeichert.spiele[id].runden).toBe(1);
  await schritte(page, 60);
  if (mitMaus) await page.mouse.click(240, 290);
  else await page.keyboard.press('Enter');
  await schritte(page, 50);
  const n = await lesen(page);
  expect(n.phase).toBe('spiel');
  expect(n.leben.anzahl).toBe(n.leben.max);
  expect(n.punkte).toBe(0);
}

/** Demo-Spieler: läuft bis zum Ende, mindestens 2 Sterne und 45 s */
export async function demoPruefen(page: Page): Promise<void> {
  await schritte(page, 20);
  await page.keyboard.press('Space');
  expect(await bis(page, (i) => i?.phase === 'ende', 60 * 200, 60)).toBe(true);
  const i = await lesen(page);
  expect(i.sterne).toBeGreaterThanOrEqual(2);
  expect(i.rundenDauer).toBeGreaterThanOrEqual(45);
}
