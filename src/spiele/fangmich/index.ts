import type { MiniSpiel, Runde } from '../../kern/spiel';
import { ERSCHEINEN, neuerZustand, schritt, STERNE } from './logik';
import { ansichtSchritt, neueAnsicht, symbol, zeichnen } from './zeichnen';

export const fangmich: MiniSpiel = {
  id: 'fangmich',
  titel: 'Fang mich',
  regel: 'Fang den Block, so oft du kannst.',
  eingaben: ['zeiger', 'richtung'],
  sterne: STERNE,
  steuerung: 'Klick · Pfeile/WASD + Leertaste',
  zuschauer: {},
  symbol,
  neu(k): Runde {
    const r = k.zufall;
    const z = neuerZustand(r);
    const a = neueAnsicht();
    const fx = k.effekte;
    // Demo-Spieler: klickt nach einer Reaktionszeit auf den Block, ab und zu knapp daneben
    let demoWarten = r.bereich(0.4, 0.7);
    return {
      schritt(dt, e) {
        if (e.aktion) a.kreuzFeder.stoss(6);
        const ev = schritt(z, dt, e, r);
        ansichtSchritt(a, z, dt);
        for (const x of ev) {
          switch (x.art) {
            case 'fang':
              fx.funken(x.x, x.y, x.schnell ? ['gold', 'hell'] : ['hell', 'spieler'], { anzahl: x.schnell ? 22 : 14, tempo: 380, streuung: Math.PI });
              fx.splitter(x.x, x.y, x.schnell ? 'gold' : 'hell', { anzahl: 10, tempo: 240, streuung: Math.PI });
              fx.welle(x.x, x.y, x.schnell ? 'gold' : 'hell', 90, 0.5);
              fx.popup(x.x, x.y - 36, x.schnell ? 'stern' : 'plus', x.schnell ? 'gold' : 'hell');
              fx.wackler(1);
              if (x.schnell) {
                fx.blitz('gold', 0.08);
                k.zuschauer?.jubeln();
                k.ton.spielen('perfekt', 1 + Math.min(x.nr, 20) * 0.02);
              } else k.ton.spielen('treffer', 1 + Math.min(x.nr, 20) * 0.03);
              break;
            case 'auftauchen':
              a.spur.length = 0;
              demoWarten = r.bereich(0.4, 0.7);
              break;
            case 'entwischt':
              // Block entwischt: zerfällt in Staub, kostet ein Leben (Anzeige, Ton, Zuschauer macht die Hülle)
              fx.staub(x.x, x.y, ['hell', 'gefahr'], { anzahl: 10, tempo: 120, streuung: Math.PI });
              k.leben.verlieren(x.x, x.y);
              break;
            case 'daneben':
              k.zuschauer?.aergern();
              fx.welle(x.x, x.y, 'gefahr', 30, 0.3);
              fx.staub(x.x, x.y, 'gefahr', { anzahl: 6, tempo: 90, streuung: Math.PI });
              fx.popup(x.x, x.y - 28, 'minus', 'gefahr');
              k.ton.spielen('fehler');
              break;
            case 'abprall':
              a.prall.stoss(4);
              a.prallWaagrecht = x.wand === 'l' || x.wand === 'r';
              fx.staub(x.x, x.y, 'hell', {
                anzahl: 4,
                tempo: 70,
                winkel: { l: 0, r: Math.PI, o: Math.PI / 2, u: -Math.PI / 2 }[x.wand],
                streuung: 0.8,
              });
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
        // guter Spieler: klickt nach 0,4–0,7 s; je schneller der Block, desto eher daneben (dann nochmal)
        if (z.alter < ERSCHEINEN) return false;
        demoWarten -= 1 / 60;
        if (demoWarten > 0) return { zeiger: { x: z.kreuz.x, y: z.kreuz.y, aktiv: true } };
        demoWarten = r.bereich(0.4, 0.7);
        const daneben = r.chance(Math.min(0.7, Math.max(0, (z.tempo - 150) / 700))) ? 50 : 0;
        // Klick dorthin, wo der Block im nächsten Schritt ist
        const x = z.block.x + z.block.vx / 60 + daneben;
        const y = z.block.y + z.block.vy / 60;
        return { aktion: true, klick: true, zeiger: { x, y, aktiv: true } };
      },
      info() {
        return { block: { x: z.block.x, y: z.block.y }, kreuz: { ...z.kreuz }, fangbar: z.alter >= ERSCHEINEN, bleibt: z.bleibt, alter: z.alter, treffer: z.treffer, fehl: z.fehl };
      },
    };
  },
};
