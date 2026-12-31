import type { MiniSpiel, Runde } from '../../kern/spiel';
import { BALKEN_Y, BODEN_Y, GOLD, neuerZustand, schritt, STERNE } from './logik';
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
              fx.splitter(x.x, BODEN_Y, x.gold ? 'gold' : 'gut', { anzahl: 10, tempo: 180, winkel: -Math.PI / 2, streuung: 1.1 });
              if (x.gold) {
                // goldene Münz-Kugel verpasst: schade, aber kein Leben
                k.ton.spielen('klick', 0.7);
              } else {
                // grüne Kugel verpasst: kostet ein Leben (Anzeige, Ton, Wackeln macht die Hülle)
                a.figur.aergern(0.5);
                k.leben.verlieren(x.x, BODEN_Y);
              }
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
        const unterste = [...z.kugeln].sort((p, q) => q.y - p.y)[0];
        if (!unterste) return false;
        // guter Spieler: schaut nach 0,1–0,35 s zur untersten Kugel, ab und zu zu spät (scheitert, wenn es schnell wird)
        const spaet = 0.01 + 0.1 * Math.min(1, z.geworfen / 70);
        if (!demoZiel || demoZiel.x !== unterste.x) demoZiel = { x: unterste.x, ab: r.chance(spaet) ? 0.9 : r.bereich(0.1, 0.3) };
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
