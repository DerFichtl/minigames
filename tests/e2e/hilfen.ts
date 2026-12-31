import { expect, type Page } from '@playwright/test';
import { info } from '../../pruefung/browser';

/**
 * Echtzeit-Tests: Eingaben während Titel-Sperre oder Überblendung werden verschluckt, und unter Last laufen
 * weniger Bilder. Darum die Aktion wiederholen, bis der erwartete Zustand eintritt, statt fest zu warten.
 */
export async function bisEsWirkt(aktion: () => Promise<void>, wirkt: () => Promise<boolean>, versuche = 8): Promise<void> {
  for (let i = 0; i < versuche; i++) {
    await aktion();
    try {
      await expect.poll(wirkt, { timeout: 1500 }).toBe(true);
      return;
    } catch {
      /* nochmal */
    }
  }
  throw new Error('Eingabe hat nicht gewirkt');
}

/** Titel → Spiel in Echtzeit: Leertaste, bis die Runde läuft und die Blende offen ist */
export async function echtzeitStart(page: Page): Promise<void> {
  await bisEsWirkt(
    () => page.keyboard.press('Space'),
    async () => ((await info(page)) as { phase?: string } | null)?.phase === 'spiel',
  );
}
