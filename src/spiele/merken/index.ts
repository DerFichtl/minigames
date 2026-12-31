import type { MiniSpiel, Runde } from '../../kern/spiel';
import { FOLGEN, feldMitte, neuerZustand, schritt, STERNE } from './logik';
import { ansichtSchritt, aufleuchten, neueAnsicht, symbol, zeichnen } from './zeichnen';

/** Tonhöhe je Feld (kleine Tonleiter, links oben tief, rechts unten hoch) */
const HOEHE = [0.67, 0.75, 0.84, 0.89, 1, 1.12, 1.26, 1.33, 1.5];

export const merken: MiniSpiel = {
  id: 'merken',
  titel: 'Merken',
  regel: 'Merk dir die Felder und tippe sie in derselben Reihenfolge.',
  eingaben: ['zeiger', 'aktion'],
  sterne: STERNE,
  steuerung: 'Klick · Tasten 1–9 · Pfeile + Leertaste',
  zuschauer: {},
  symbol,
  neu(k): Runde {
    const r = k.zufall;
    const z = neuerZustand();
    const a = neueAnsicht();
    const fx = k.effekte;
    // Demo-Spieler: tippt nach 0,3–0,5 s, bei Folge 5 einmal daneben
    let demoReaktion = 0.4;
    let demoFehler = true;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'zeigen': {
              const m = feldMitte(x.feld);
              a.puls[x.feld].stoss(5);
              fx.welle(m.x, m.y, 'spieler', 60, 0.3);
              k.ton.spielen('klick', HOEHE[x.feld]);
              break;
            }
            case 'bereit':
              demoReaktion = r.bereich(0.3, 0.5);
              break;
            case 'tipp': {
              const m = feldMitte(x.feld);
              aufleuchten(a, x.feld, 'spieler', 0.35);
              a.punktPuls[x.index].stoss(30);
              fx.funken(m.x, m.y, ['spieler', 'hell'], { anzahl: 8, tempo: 200, streuung: Math.PI });
              k.ton.spielen('klick', HOEHE[x.feld]);
              demoReaktion = r.bereich(0.25, 0.45);
              break;
            }
            case 'folge': {
              // nur die Felder der Folge leuchten grün nach
              new Set(z.folge).forEach((f) => aufleuchten(a, f, 'gut', 0.6));
              const m = feldMitte(4);
              fx.welle(m.x, m.y, 'gut', 190, 0.45);
              fx.funken(m.x, m.y, ['gut', 'hell', 'gold'], { anzahl: 24, tempo: 340, streuung: Math.PI });
              fx.popup(500, 60, 'plus', 'gut');
              fx.blitz('gut', 0.06);
              k.zuschauer?.jubeln();
              k.ton.spielen('perfekt', 1 + z.nr * 0.04);
              break;
            }
            case 'falsch': {
              if (x.feld >= 0) {
                const m = feldMitte(x.feld);
                aufleuchten(a, x.feld, 'gefahr', 0.8);
                a.wackeln[x.feld].stoss(16);
                fx.splitter(m.x, m.y, 'gefahr', { anzahl: 12, tempo: 200, streuung: Math.PI });
              }
              fx.popup(140, 120, 'minus', 'gefahr');
              k.zuschauer?.aergern();
              fx.wackler(x.leben === 0 ? 2 : 1);
              k.ton.spielen('fehler');
              break;
            }
            case 'ende':
              if (z.fehl === 0) fx.konfetti(320, 120, ['gold', 'spieler', 'gut', 'hell']);
              k.ende({ punkte: x.punkte });
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        return { punkte: z.punkte, fortschritt: [Math.max(1, z.nr), FOLGEN] };
      },
      demo() {
        if (z.phase !== 'eingabe' || z.phaseZeit < demoReaktion) return false;
        let f = z.folge[z.pos];
        if (z.nr === 5 && z.pos === 2 && demoFehler) {
          demoFehler = false;
          f = (f + 4) % 9;
        }
        return { aktion: true, klick: true, zeiger: { ...feldMitte(f), aktiv: true } };
      },
      info() {
        return {
          phase: z.phase,
          folge: z.folge,
          pos: z.pos,
          nr: z.nr,
          leben: z.leben,
          geschafft: z.geschafft,
          fehl: z.fehl,
          auswahl: z.auswahl,
          zeigt: z.zeigt,
        };
      },
    };
  },
};
