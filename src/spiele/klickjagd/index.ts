import type { MiniSpiel, Runde } from '../../kern/spiel';
import { feldMitte, neuerZustand, schritt, STERNE, ZIELE } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen, ZIEL_R } from './zeichnen';

export const klickjagd: MiniSpiel = {
  id: 'klickjagd',
  titel: 'Klick-Jagd',
  regel: 'Triff jedes Ziel, bevor es verschwindet.',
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
    // Demo-Spieler: trifft nach 0,3–0,6 s, jedes 6. Ziel lässt er fast ablaufen
    let demoReaktion = 0.4;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          const m = 'feld' in x ? feldMitte(x.feld) : { x: 320, y: 180 };
          switch (x.art) {
            case 'neu':
              fx.welle(m.x, m.y, 'gut', 44, 0.3);
              demoReaktion = z.nr % 6 === 0 ? x.leben * 0.8 : r.bereich(0.3, 0.6);
              break;
            case 'treffer':
              a.rahmen = { ...m };
              a.leuchten[x.feld] = { farbe: x.schnell ? 'gold' : 'gut', zeit: 0.6 };
              fx.funken(m.x, m.y, x.schnell ? ['gold', 'gut', 'hell'] : ['gut', 'hell'], {
                anzahl: x.schnell ? 18 : 12,
                tempo: 300,
                streuung: Math.PI,
              });
              fx.welle(m.x, m.y, x.schnell ? 'gold' : 'gut', ZIEL_R + 30 * x.rest + 20);
              fx.popup(m.x, m.y - 34, x.schnell ? 'stern' : 'plus', x.schnell ? 'gold' : 'hell');
              if (x.schnell) {
                fx.blitz('gold', 0.06);
                k.zuschauer?.jubeln();
                k.ton.spielen('perfekt', 1 + z.treffer * 0.03);
              } else k.ton.spielen('treffer', 1 + z.treffer * 0.03);
              break;
            case 'falsch':
              a.rahmen = { ...m };
              a.wackeln[x.feld].stoss(14);
              fx.staub(m.x, m.y, 'gefahr', { anzahl: 5, tempo: 80, streuung: Math.PI });
              k.ton.spielen('klick', 0.7);
              break;
            case 'weg':
              k.zuschauer?.aergern();
              a.leuchten[x.feld] = { farbe: 'gefahr', zeit: 0.4 };
              fx.splitter(m.x, m.y, 'gefahr', { anzahl: 12, tempo: 200, streuung: Math.PI });
              fx.popup(m.x, m.y - 34, 'minus', 'gefahr');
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
        return { punkte: z.punkte, fortschritt: [z.nr, ZIELE] };
      },
      demo() {
        if (!z.ziel || z.ziel.alter < demoReaktion) return false;
        const m = feldMitte(z.ziel.feld);
        return { aktion: true, klick: true, zeiger: { ...m, aktiv: true } };
      },
      info() {
        return { ziel: z.ziel ? { feld: z.ziel.feld, alter: z.ziel.alter } : null, auswahl: z.auswahl, treffer: z.treffer, fehl: z.fehl, nr: z.nr };
      },
    };
  },
};
