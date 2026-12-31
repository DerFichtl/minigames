import type { Page } from '@playwright/test';

/** Hilfen, um die Seite im Standbild-Modus Schritt für Schritt zu steuern (für Prüfbilder und Tests). */
export async function oeffnen(page: Page, basis: string, query: string): Promise<void> {
  await page.goto(`${basis}${query}`);
  await page.waitForFunction(() => (window as unknown as { __mg?: { bereit: boolean } }).__mg?.bereit === true);
}

type MG = {
  schritte(n: number): void;
  drueck(): void;
  info(): { phase: string; fortschritt: [number, number] | null } | null;
};

export async function schritte(page: Page, n: number): Promise<void> {
  await page.evaluate((n) => (window as unknown as { __mg: MG }).__mg.schritte(n), n);
}

export async function drueck(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as { __mg: MG }).__mg.drueck());
}

export async function info(page: Page) {
  return page.evaluate(() => (window as unknown as { __mg: MG }).__mg.info());
}

/** Titel → Spiel (Aktion drücken, Blende abwarten) */
export async function spielStarten(page: Page): Promise<void> {
  await schritte(page, 20);
  await drueck(page);
  await schritte(page, 50);
}

/** so lange Schritte machen, bis die Bedingung erfüllt ist (höchstens `max` Schritte) */
export async function bis(
  page: Page,
  bedingung: (i: Awaited<ReturnType<typeof info>>) => boolean,
  max = 6000,
  je = 1,
): Promise<boolean> {
  for (let n = 0; n < max; n += je) {
    if (bedingung(await info(page))) return true;
    await schritte(page, je);
  }
  return false;
}

/** Pixel der Leinwand (bei deviceScaleFactor 1 = 640 × 360) */
export async function pixel(page: Page): Promise<{ daten: number[]; breite: number }> {
  return page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    const g = c.getContext('2d')!;
    const d = g.getImageData(0, 0, c.width, c.height);
    return { daten: Array.from(d.data), breite: c.width };
  });
}
