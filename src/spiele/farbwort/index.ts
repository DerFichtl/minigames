import type { MiniSpiel, Runde } from '../../kern/spiel';
import { AUFGABEN, feldMitte, neuerZustand, schritt, STERNE, VORLAGE } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const farbwort: MiniSpiel = {
  id: 'farbwort',
  titel: 'Farbe oder Form',
  regel: 'Wähle das Feld mit gleicher Farbe oder Form, wie das Zeichen zeigt.',
  eingaben: ['zeiger', 'aktion'],
  sterne: STERNE,
  steuerung: 'Klick · Tasten 1–4 · ← → + Leertaste',
  symbol,
  neu(k): Runde {
    const r = k.zufall;
    const z = neuerZustand(r);
    const a = neueAnsicht(z.plan[0]);
    const fx = k.effekte;
    // Demo-Spieler: antwortet nach 0,5–0,9 s, tappt jede 7. Aufgabe in die Falle
    let demoReaktion = 0.7;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'neu':
              a.vorlage.wert = -40;
              a.vorlage.tempo = 0;
              demoReaktion = r.bereich(0.5, 0.9) + (x.wechsel ? 0.3 : 0);
              if (x.wechsel) {
                a.regel = x.regel;
                a.wechselZeit = 0;
                a.zeichen.stoss(40);
                fx.welle(VORLAGE.x - 130, VORLAGE.y, 'gold', 70, 0.35);
                fx.welle(VORLAGE.x + 130, VORLAGE.y, 'gold', 70, 0.35);
                k.ton.spielen('start', 1.2);
              } else k.ton.spielen('klick', 0.8);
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
                k.ton.spielen('perfekt', 1 + z.richtigAnz * 0.03);
              } else k.ton.spielen('treffer', 1 + z.richtigAnz * 0.03);
              break;
            }
            case 'falsch': {
              const m = feldMitte(x.feld);
              a.wackeln[x.feld].stoss(16);
              fx.splitter(m.x, m.y, 'gefahr', { anzahl: 12, tempo: 200, streuung: Math.PI });
              fx.popup(m.x, m.y - 56, 'minus', 'gefahr');
              fx.wackler(1);
              k.ton.spielen('fehler');
              break;
            }
            case 'zeit':
              fx.popup(VORLAGE.x, VORLAGE.y - 80, 'minus', 'gefahr');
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
        const f = z.nr % 7 === 0 ? auf.falle : auf.richtig;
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
          aufgabe: auf ? { regel: auf.regel, richtig: auf.richtig, falle: auf.falle, alter: auf.alter, wechsel: auf.wechsel } : null,
        };
      },
    };
  },
};
