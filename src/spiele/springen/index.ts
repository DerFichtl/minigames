import type { MiniSpiel, Runde } from '../../kern/spiel';
import { DT } from '../../kern/schleife';
import { BODEN_Y, LAEUFER, LAEUFER_X, laeuferWelt, MUENZEN, neuerZustand, schritt, STERNE, tempoBei, type Zustand } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

/** Demo: wann ein guter Spieler springt und wie lange er hält (Blick auf das nächste Hindernis) */
function demoPlan(z: Zustand, fehler: number): { druck: boolean; halten: boolean } {
  const m = laeuferWelt(z);
  const n = z.hindernisse.find((h) => !h.ergebnis && h.x + h.b > m - LAEUFER / 2);
  if (!n || !z.amBoden) return { druck: false, halten: z.vy > 0 };
  const abstand = n.x - (m + LAEUFER / 2);
  const tempo = tempoBei(z.strecke);
  // Absprung so, dass die Mitte des Bogens über der Mitte des Hindernisses liegt; fehler = Zeit-Ungenauigkeit (s)
  const bogen = 0.66 * tempo;
  const ideal = (bogen - n.b - LAEUFER) / 2 + fehler * tempo;
  return { druck: abstand <= ideal && abstand > ideal - tempo * DT * 1.5, halten: true };
}

export const springen: MiniSpiel = {
  id: 'springen',
  titel: 'Springen',
  regel: 'Spring über Blöcke und Löcher, halten springt höher.',
  leben: 3,
  eingaben: ['aktion'],
  sterne: STERNE,
  muenzen: MUENZEN,
  steuerung: 'Leertaste oder Klick · halten = höher',
  symbol,
  neu(k): Runde {
    const z = neuerZustand(k.zufall);
    const a = neueAnsicht();
    const fx = k.effekte;
    /** Demo-Spieler: Zeit-Ungenauigkeit wie ein Mensch (meist bis ±0,08 s, selten mehr) */
    // wird mit der Zeit müde (ungenauer), damit auch ein guter Demo-Lauf irgendwann endet
    const demoUngenau = () =>
      (k.zufall.bereich(-0.08, 0.08) + (k.zufall.chance(0.08) ? k.zufall.bereich(-0.16, 0.16) : 0)) * (1 + z.zeit / 200);
    let demoFehler = demoUngenau();
    const fuss = () => BODEN_Y - z.y;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e.aktion, e.aktionGehalten, k.zufall);
        ansichtSchritt(a, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'sprung':
              a.feder.stoss(-1.2);
              fx.staub(LAEUFER_X - 10, BODEN_Y - 4, 'hell', { anzahl: 3 });
              k.ton.spielen('klick');
              demoFehler = demoUngenau();
              break;
            case 'landung':
              a.feder.stoss(Math.min(3.5, 1 + x.tempo / 400));
              fx.staub(LAEUFER_X, BODEN_Y - 4, 'hell', { anzahl: 4 });
              break;
            case 'frei':
              fx.popup(LAEUFER_X, fuss() - LAEUFER - 16, 'plus', 'hell');
              k.ton.spielen('treffer', 1 + z.frei * 0.02);
              if (z.frei % 5 === 0) {
                a.figur.jubeln(0.5);
                fx.funken(LAEUFER_X, fuss() - LAEUFER / 2, ['gold', 'hell'], { anzahl: 12 });
                fx.welle(LAEUFER_X, fuss() - LAEUFER / 2, 'gold', 60);
              }
              break;
            case 'treffer':
              fx.splitter(LAEUFER_X + LAEUFER / 2, fuss() - LAEUFER / 2, ['gefahr', 'spieler'], { anzahl: 16, tempo: 260 });
              fx.welle(LAEUFER_X + LAEUFER / 2, fuss() - LAEUFER / 2, 'gefahr', 50, 0.35);
              fx.popup(LAEUFER_X, fuss() - LAEUFER - 16, 'minus', 'gefahr');
              a.feder.stoss(3);
              a.figur.aergern();
              k.leben.verlieren(LAEUFER_X, fuss() - LAEUFER / 2);
              break;
            case 'sturz':
              fx.splitter(LAEUFER_X, BODEN_Y, ['spieler', 'hell'], { anzahl: 12, winkel: -Math.PI / 2, streuung: 0.8, tempo: 220 });
              fx.popup(LAEUFER_X, BODEN_Y - 50, 'minus', 'gefahr');
              a.figur.aergern(1);
              k.leben.verlieren(LAEUFER_X, BODEN_Y);
              break;
            case 'zurueck':
              fx.welle(LAEUFER_X, BODEN_Y - LAEUFER / 2, 'spieler', 40, 0.3);
              a.feder.stoss(2);
              break;
            case 'muenze':
              k.muenze(x.x - z.strecke, BODEN_Y - x.hoehe);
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
        const p = demoPlan(z, demoFehler);
        return { aktion: p.druck, aktionGehalten: p.druck || p.halten };
      },
      info() {
        const m = laeuferWelt(z);
        const n = z.hindernisse.find((h) => !h.ergebnis && h.x + h.b > m - LAEUFER / 2);
        return {
          frei: z.frei,
          fehl: z.fehl,
          amBoden: z.amBoden,
          tempo: tempoBei(z.strecke),
          ueberLoch: !z.amBoden && z.y > 20 && z.hindernisse.some((h) => h.h === 0 && h.x < m && h.x + h.b > m),
          naechster: n ? { abstand: n.x - (m + LAEUFER / 2), b: n.b, art: n.art } : null,
          muenzeVorn: z.muenzen.find((mu) => !mu.geholt && mu.x > m)?.x ?? null,
        };
      },
    };
  },
};
