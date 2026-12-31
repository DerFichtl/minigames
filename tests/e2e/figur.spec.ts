import { expect, test } from '@playwright/test';
import { oeffnen, schritte } from '../../pruefung/browser';

test('Figur-Bogen lädt und läuft ohne Fehler', async ({ page }) => {
  const fehler: string[] = [];
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') fehler.push(m.text());
  });
  await oeffnen(page, '/', '?figur&standbild&seed=1');
  await schritte(page, 200);
  expect(fehler).toEqual([]);
});
