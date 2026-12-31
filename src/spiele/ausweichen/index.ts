import type { MiniSpiel, Runde } from '../../kern/spiel';
import { BODEN_Y, DAUER, MUENZEN, neuerZustand, schritt, SPIELER, SPIELER_Y, SPUREN, STEIN, STERNE } from './logik';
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
              fx.welle(SPUREN[x.spur], SPIELER_Y + 10, 'gefahr', 60);
              fx.blitz('gefahr', 0.12);
              fx.popup(SPUREN[x.spur], SPIELER_Y - 30, 'minus', 'gefahr');
              fx.wackler(2);
              k.ton.spielen('fehler');
              break;
            case 'ende':
              if (z.treffer === 0) a.figur.jubeln(2);
              if (z.treffer === 0) fx.konfetti(320, 120, ['gold', 'spieler', 'gut', 'hell']);
              k.ende({ punkte: x.punkte });
              break;
          }
        }
      },
      zeichnen(g) {
        zeichnen(g, z, a, fx);
      },
      anzeige() {
        // Zeit als 10 Kästchen à 3 s
        return { punkte: z.punkte, fortschritt: [Math.min(10, Math.floor((z.zeit / DAUER) * 10)), 10] };
      },
      demo() {
        // weicht aus wie ein guter Spieler; ab und zu kurz unaufmerksam
        demoSchlaf = Math.max(0, demoSchlaf - 1 / 60);
        if (demoSchlaf > 0) return false;
        const gefahr = (s: number, sicht: number) =>
          z.steine.some((st) => st.spur === s && !st.gezaehlt && st.warten <= 0 && st.y + STEIN / 2 > SPIELER_Y - sicht && st.y - STEIN / 2 < SPIELER_Y + SPIELER);
        if (!gefahr(z.spur, 150)) {
          // keine Gefahr: zu einer Münze wechseln, wenn der Weg frei ist
          const m = z.muenzen.find((x) => x.spur !== z.spur && x.y > SPIELER_Y - 220 && x.y < SPIELER_Y);
          if (!m) return false;
          const d = Math.sign(m.spur - z.spur);
          return gefahr(z.spur + d, 60) ? false : { richtungNeu: { x: d, y: 0 } };
        }
        if (r.chance(0.04)) {
          demoSchlaf = 0.5;
          return false;
        }
        const frei = [0, 1, 2].filter((s) => !gefahr(s, 150)).sort((p, q) => Math.abs(p - z.spur) - Math.abs(q - z.spur));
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
