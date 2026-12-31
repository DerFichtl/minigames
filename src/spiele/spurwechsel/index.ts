import type { MiniSpiel, Runde } from '../../kern/spiel';
import {
  neuerZustand,
  REIHEN,
  schritt,
  SPERRE_B,
  type Spur,
  spurAn,
  SPUR_Y,
  STERNE,
  WAGEN_B,
  WAGEN_X,
  wagenWelt,
  type Zustand,
} from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

/** Demo: Spur der nächsten Reihe wählen (Münze bevorzugt), kurz vor der Reihe wechseln */
function demoZiel(z: Zustand, reaktion: number): Spur | null {
  const vorn = wagenWelt(z) + WAGEN_B / 2;
  const r = z.reihen.find((x) => !x.ergebnis && x.x + SPERRE_B > vorn - WAGEN_B);
  if (!r || r.x - vorn > reaktion) return null;
  if (r.muenze !== null && !r.muenzeGeholt) return r.muenze;
  if (!r.belegt[z.spur]) return null;
  const frei = ([0, 1, 2] as Spur[]).filter((s) => !r.belegt[s]);
  return frei.sort((a, b) => Math.abs(a - z.spur) - Math.abs(b - z.spur))[0];
}

export const spurwechsel: MiniSpiel = {
  id: 'spurwechsel',
  titel: 'Spurwechsel',
  regel: 'Wechsle die Spur, weich den Sperren aus und sammle Münzen.',
  eingaben: ['richtung', 'zeiger'],
  sterne: STERNE,
  steuerung: '↑ ↓ oder W/S · Spur anklicken',
  symbol,
  neu(k): Runde {
    const z = neuerZustand(k.zufall);
    const a = neueAnsicht();
    const fx = k.effekte;
    let reaktion = k.zufall.bereich(140, 220);
    return {
      schritt(dt, e) {
        // Tasten Hoch/Runter (W/S) oder Klick auf eine Spur
        const ziel = e.aktion && e.klick ? spurAn(e.zeiger.y) : null;
        const ev = schritt(z, dt, e.richtungNeu.y, ziel);
        ansichtSchritt(a, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'wechsel':
              a.feder.stoss(1.2);
              fx.staub(WAGEN_X - WAGEN_B / 2, SPUR_Y[x.von], 'linie', { anzahl: 3 });
              k.ton.spielen('klick', x.nach < x.von ? 1.1 : 0.95);
              reaktion = k.zufall.bereich(140, 220);
              break;
            case 'rand':
              a.feder.stoss(-1.5);
              fx.wackler(1);
              break;
            case 'muenze':
              fx.funken(x.x, x.y, ['gold', 'hell'], { anzahl: 10, tempo: 220 });
              fx.welle(x.x, x.y, 'gold', 40, 0.3);
              fx.popup(x.x, x.y - 24, 'plus', 'gold');
              k.ton.spielen('muenze');
              break;
            case 'unfall':
              fx.splitter(x.x, x.y, ['gefahr', 'hell'], { anzahl: 16, tempo: 260 });
              fx.splitter(WAGEN_X + WAGEN_B / 2, z.y, 'spieler', { anzahl: 8, tempo: 200 });
              fx.welle(x.x, x.y, 'gefahr', 56, 0.35);
              fx.popup(WAGEN_X, z.y - 34, 'minus', 'gefahr');
              fx.wackler(3);
              a.feder.stoss(-3);
              k.ton.spielen('fehler');
              break;
            case 'frei':
              k.ton.spielen('treffer', 1 + x.reihe * 0.015);
              if (z.frei % 6 === 0) fx.welle(WAGEN_X, z.y, 'spieler', 50, 0.3);
              break;
            case 'ziel':
              fx.konfetti(WAGEN_X + 60, z.y, ['gold', 'spieler', 'gut', 'hell']);
              k.ende({ punkte: x.punkte });
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        return { punkte: z.punkte };
      },
      demo() {
        const ziel = demoZiel(z, reaktion);
        if (ziel === null || ziel === z.spur) return {};
        return { richtungNeu: { x: 0, y: ziel > z.spur ? 1 : -1 } };
      },
      info() {
        const vorn = wagenWelt(z) + WAGEN_B / 2;
        const r = z.reihen.find((x) => !x.ergebnis && x.x + SPERRE_B > vorn - WAGEN_B);
        return {
          spur: z.spur,
          frei: z.frei,
          unfaelle: z.unfaelle,
          muenzen: z.muenzen,
          reihen: REIHEN,
          naechste: r ? { abstand: r.x - vorn, belegt: r.belegt, muenze: r.muenzeGeholt ? null : r.muenze } : null,
        };
      },
    };
  },
};
