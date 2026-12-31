import type { MiniSpiel, Runde } from '../../kern/spiel';
import { BALKEN_Y, BODEN_Y, GOLD, KUGELN, neuerZustand, schritt, STERNE } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const auffangen: MiniSpiel = {
  id: 'auffangen',
  titel: 'Auffangen',
  regel: 'Fang alle Kugeln mit dem Balken auf.',
  eingaben: ['richtung', 'zeiger'],
  sterne: STERNE,
  muenzen: GOLD,
  steuerung: '← → oder A/D · Maus bewegen',
  symbol,
  neu(k): Runde {
    const r = k.zufall;
    const z = neuerZustand();
    const a = neueAnsicht();
    const fx = k.effekte;
    // Demo-Spieler: fährt zur untersten Kugel, schaut ab und zu zu spät hin
    let demoZiel: { x: number; ab: number } | null = null;
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'fang': {
              a.feder.stoss(x.gold ? 4 : 3);
              const farben: ('gold' | 'gut' | 'hell')[] = x.gold ? ['gold', 'hell'] : ['gut', 'hell'];
              fx.funken(x.x, BALKEN_Y, farben, { anzahl: x.gold ? 16 : 10, tempo: 280, winkel: -Math.PI / 2, streuung: 0.9 });
              fx.welle(x.x, BALKEN_Y, x.gold ? 'gold' : 'gut', x.gold ? 70 : 50);
              fx.popup(x.x, BALKEN_Y - 30, x.gold ? 'stern' : 'plus', x.gold ? 'gold' : 'hell');
              if (x.gold) {
                fx.blitz('gold', 0.07);
                k.muenze(x.x, BALKEN_Y - 10);
              } else k.ton.spielen('treffer', 1 + z.gefangen * 0.03);
              break;
            }
            case 'verpasst':
              a.figur.aergern(0.4);
              fx.splitter(x.x, BODEN_Y, x.gold ? 'gold' : 'gut', { anzahl: 10, tempo: 180, winkel: -Math.PI / 2, streuung: 1.1 });
              fx.welle(x.x, BODEN_Y, 'gefahr', 40, 0.35);
              fx.wackler(1);
              k.ton.spielen('fehler');
              break;
            case 'ende':
              if (z.fehl === 0) a.figur.jubeln(2);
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
        return { punkte: z.punkte, fortschritt: [z.erledigt, KUGELN] };
      },
      demo() {
        const unterste = [...z.kugeln].sort((p, q) => q.y - p.y)[0];
        if (!unterste) return false;
        if (!demoZiel || demoZiel.x !== unterste.x) demoZiel = { x: unterste.x, ab: r.chance(0.1) ? 1.0 : r.bereich(0.1, 0.3) };
        demoZiel.ab -= 1 / 60;
        if (demoZiel.ab > 0) return false;
        const d = unterste.x - z.balkenX;
        return { richtung: { x: Math.abs(d) > 8 ? Math.sign(d) : 0, y: 0 } };
      },
      info() {
        return { balkenX: z.balkenX, kugeln: z.kugeln.map((q) => ({ x: q.x, y: q.y })), gefangen: z.gefangen, fehl: z.fehl, erledigt: z.erledigt };
      },
    };
  },
};
