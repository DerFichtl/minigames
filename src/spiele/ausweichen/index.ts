import type { MiniSpiel, Runde } from '../../kern/spiel';
import { BODEN_Y, MUENZEN, neuerZustand, schritt, SPIELER, SPIELER_Y, SPUREN, STEIN, STERNE } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const ausweichen: MiniSpiel = {
  id: 'ausweichen',
  titel: 'Ausweichen',
  regel: 'Weich den fallenden Steinen aus.',
  eingaben: ['richtung', 'zeiger'],
  sterne: STERNE,
  muenzen: MUENZEN,
  steuerung: '← → oder A/D · Spur anklicken',
  symbol,
  neu(k): Runde {
    const r = k.zufall;
    const z = neuerZustand();
    const a = neueAnsicht();
    const fx = k.effekte;
    let demoSchlaf = 0;
    const demoGesehen = new WeakSet<object>();
    return {
      schritt(dt, e) {
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'wechsel':
              a.feder.stoss(3);
              fx.staub(SPUREN[x.von], SPIELER_Y + SPIELER - 4, 'spieler', { anzahl: 5, tempo: 90, winkel: x.nach > x.von ? Math.PI : 0, streuung: 0.6 });
              k.ton.spielen('klick', 0.9 + x.nach * 0.1);
              break;
            case 'vorbei':
              a.aufblitzen[x.spur] = 0.4;
              fx.staub(SPUREN[x.spur], BODEN_Y - 4, ['gefahr', 'hell'], { anzahl: 5, tempo: 110, streuung: 0.9 });
              break;
            case 'muenze':
              a.feder.stoss(1.5);
              k.muenze(SPUREN[x.spur], x.y);
              break;
            case 'treffer':
              a.figur.aergern();
              fx.splitter(SPUREN[x.spur], SPIELER_Y, ['gefahr', 'spieler'], { anzahl: 16, tempo: 260, streuung: Math.PI });
              // Treffer kostet ein Leben (Anzeige, Ton, Wackeln, Blitz macht die Hülle)
              k.leben.verlieren(SPUREN[x.spur], SPIELER_Y + 10);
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
        // weicht aus wie ein guter Spieler; ab und zu kurz unaufmerksam
        demoSchlaf = Math.max(0, demoSchlaf - 1 / 60);
        if (demoSchlaf > 0) return false;
        const gefahr = (s: number, sicht: number) =>
          z.steine.some((st) => st.spur === s && !st.gezaehlt && st.warten <= 0 && st.y + STEIN / 2 > SPIELER_Y - sicht && st.y - STEIN / 2 < SPIELER_Y + SPIELER);
        // Münzen liegen in der freien Spur: die Demo jagt ihnen nicht nach, nimmt beim Ausweichen aber die Spur mit Münze
        if (!gefahr(z.spur, 150)) return false;
        // Aussetzer: einmal je Stein entschieden, mit der Zeit häufiger (anfangs nie, nach 75 s etwa jeder 9. Stein)
        const neuGesehen = z.steine.filter((st) => st.spur === z.spur && !st.gezaehlt && st.warten <= 0 && !demoGesehen.has(st));
        for (const st of neuGesehen) demoGesehen.add(st);
        if (neuGesehen.length && r.chance(0.11 * Math.min(1, z.zeit / 75))) {
          demoSchlaf = 0.5;
          return false;
        }
        const mitMuenze = (sp: number) => z.muenzen.some((m) => m.spur === sp && !m.geholt && m.y < SPIELER_Y + SPIELER);
        const frei = [0, 1, 2]
          .filter((s) => !gefahr(s, 150))
          .sort((p, q) => Math.abs(p - z.spur) - Math.abs(q - z.spur) || Number(mitMuenze(q)) - Number(mitMuenze(p)));
        if (!frei.length) return false;
        const d = Math.sign(frei[0] - z.spur);
        if (gefahr(z.spur + d, 10)) return false;
        return { richtungNeu: { x: d, y: 0 } };
      },
      info() {
        return {
          spur: z.spur,
          steine: z.steine.filter((s) => !s.gezaehlt && s.warten <= 0).map((s) => ({ spur: s.spur, y: s.y })),
          treffer: z.treffer,
          vorbei: z.vorbei,
          geholt: z.geholt,
          muenzen: z.muenzen.map((m) => ({ spur: m.spur, y: m.y })),
          zeit: z.zeit,
        };
      },
    };
  },
};
