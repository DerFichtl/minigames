import type { MiniSpiel, Runde } from '../../kern/spiel';
import { AUFGABEN, feldMitte, neuerZustand, schritt, STERNE, VORLAGE } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

/** id bleibt „farbwort“ (Speicherstand); Titel und Regel sind neu und einfacher. */
export const farbwort: MiniSpiel = {
  id: 'farbwort',
  titel: 'Gleiche Farbe',
  regel: 'Tipp die gleiche Farbe.',
  eingaben: ['zeiger', 'aktion'],
  sterne: STERNE,
  steuerung: 'Klick · Tasten 1–4 · ← → + Leertaste',
  zuschauer: {},
  symbol,
  neu(k): Runde {
    const r = k.zufall;
    const z = neuerZustand();
    const a = neueAnsicht();
    const fx = k.effekte;
    // Demo-Spieler: antwortet nach 0,45–0,9 s, jede 7. Aufgabe daneben
    let demoReaktion = 0.6;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'neu':
              a.vorlage.wert = -40;
              a.vorlage.tempo = 0;
              demoReaktion = r.bereich(0.45, 0.9);
              k.ton.spielen('klick', 0.8);
              break;
            case 'richtig': {
              const m = feldMitte(x.feld);
              fx.funken(m.x, m.y, x.schnell ? ['gold', 'gut', 'hell'] : ['gut', 'hell'], {
                anzahl: x.schnell ? 18 : 12,
                tempo: 300,
                streuung: Math.PI,
              });
              fx.welle(m.x, m.y, x.schnell ? 'gold' : 'gut', 64);
              fx.popup(m.x, m.y - 56, x.schnell ? 'stern' : 'plus', x.schnell ? 'gold' : 'hell');
              if (x.schnell) {
                fx.blitz('gold', 0.06);
                k.zuschauer?.jubeln();
                k.ton.spielen('perfekt', 1 + z.richtigAnz * 0.03);
              } else k.ton.spielen('treffer', 1 + z.richtigAnz * 0.03);
              break;
            }
            case 'falsch': {
              const m = feldMitte(x.feld);
              a.wackeln[x.feld].stoss(16);
              k.zuschauer?.aergern();
              fx.splitter(m.x, m.y, 'gefahr', { anzahl: 12, tempo: 200, streuung: Math.PI });
              fx.popup(m.x, m.y - 56, 'minus', 'gefahr');
              fx.wackler(1);
              k.ton.spielen('fehler');
              break;
            }
            case 'zeit':
              k.zuschauer?.aergern();
              fx.popup(VORLAGE.x, VORLAGE.y - 84, 'minus', 'gefahr');
              fx.wackler(1);
              k.ton.spielen('fehler');
              break;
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
        return { punkte: z.punkte, fortschritt: [Math.max(1, z.nr), AUFGABEN] };
      },
      demo() {
        const auf = z.aufgabe;
        if (z.phase !== 'aufgabe' || !auf || auf.alter < demoReaktion) return false;
        const f = z.nr % 7 === 0 ? (auf.richtig + 1) % 4 : auf.richtig;
        return { aktion: true, klick: true, zeiger: { ...feldMitte(f), aktiv: true } };
      },
      info() {
        const auf = z.aufgabe;
        return {
          phase: z.phase,
          nr: z.nr,
          auswahl: z.auswahl,
          richtigAnz: z.richtigAnz,
          fehl: z.fehl,
          aufgabe: auf ? { richtig: auf.richtig, alter: auf.alter, farbe: auf.farbe, form: auf.form } : null,
        };
      },
    };
  },
};
