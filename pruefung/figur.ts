import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { augenMasse, augenRand, FIGUR_MIN } from '../src/kern/figur';
import type { Befund } from './code';

/** Größen, in denen die Figur vorkommt (Lebens-Köpfe 14 = FIGUR_MIN, Map 16, Zuschauer 28, Läufer 30 …) und ein paar mehr */
export const FIGUR_GROESSEN = [14, 15, 16, 18, 20, 24, 28, 30, 34, 36, 40, 48, 60];

/**
 * Figur-Regel: Augen liegen mit Rand innerhalb des Körpers (ragen nie über die Kante oder in die runden Ecken),
 * sind mindestens 4 px breit und hoch und überlappen sich nicht.
 */
export function figurPruefen(groessen = FIGUR_GROESSEN): Befund[] {
  const befunde: Befund[] = [];
  for (const s of groessen) {
    for (const ansicht of ['seite', 'vorne'] as const) {
      for (const blick of [1, -1]) {
        const augen = augenMasse(s, ansicht, blick);
        const ort = `Figur ${s} px, ${ansicht}${ansicht === 'seite' ? (blick > 0 ? ' rechts' : ' links') : ''}`;
        const rand = Math.min(2, augenRand(s));
        for (const a of augen) {
          if (a.b < 4 || a.h < 4) befunde.push({ teil: 'code', ort, text: `Auge kleiner als 4 px (${a.b} × ${a.h})` });
          if (a.x < -s / 2 + rand - 1e-9 || a.x + a.b > s / 2 - rand + 1e-9)
            befunde.push({ teil: 'code', ort, text: `Auge ragt seitlich über den Körper (x ${a.x} bis ${a.x + a.b}, Körper ±${s / 2})` });
          if (a.y < -s + rand - 1e-9 || a.y + a.h > -rand + 1e-9)
            befunde.push({ teil: 'code', ort, text: `Auge ragt oben/unten über den Körper (y ${a.y} bis ${a.y + a.h})` });
        }
        if (augen.length === 2 && augen[0].x + augen[0].b > augen[1].x)
          befunde.push({ teil: 'code', ort, text: 'Augen überlappen sich' });
      }
    }
  }
  return befunde;
}

/** Im Code: Figur nie kleiner als FIGUR_MIN zeichnen (feste Zahlen bei zeichneFigur/zeichneBewegteFigur) */
export function figurGroessenImCode(wurzel: string): Befund[] {
  const befunde: Befund[] = [];
  const dateien = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? dateien(p) : /\.ts$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
    });
  for (const datei of dateien(join(wurzel, 'src'))) {
    const zeilen = readFileSync(datei, 'utf8').split('\n');
    zeilen.forEach((z, i) => {
      const m = /zeichne(?:Bewegte)?Figur\(.*groesse:\s*(\d+)/.exec(z);
      if (m && Number(m[1]) < FIGUR_MIN)
        befunde.push({ teil: 'code', ort: `${relative(wurzel, datei)}:${i + 1}`, text: `Figur ${m[1]} px, kleiner als ${FIGUR_MIN} px` });
    });
  }
  return befunde;
}
