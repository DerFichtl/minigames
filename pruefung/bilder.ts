/**
 * Bilder je Spiel (deviceScaleFactor 2) nach bilder/: `npm run bilder -- <id> [<id> …]` (ohne id: alle Spiele mit Eintrag unten)
 * Je Spiel: Titel, Spiel mit Effekt, Ende, Vorher/Nachher. Dazu die Musterszene. Kontaktbogen kommt aus `npm run pruefung`.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { createServer } from 'vite';
import { SPIELE } from '../src/spiele';
import { bis, info, oeffnen, schritte, spielStarten } from './browser';

type Info = (NonNullable<Awaited<ReturnType<typeof info>>> & { punkte?: number }) | null;

/** Je Spiel: altes Bild (bilder/vorher/) und wann das Spielbild entsteht. */
interface BildPlan {
  alt: string;
  altName: string;
  /** Bedingung für den Moment „Spiel mit Effekt“ (bekommt Info jetzt und vorher) */
  moment: (jetzt: Info, vorher: Info) => boolean;
  /** so viele Schritte nach dem Moment, damit der Effekt gut sichtbar ist */
  nach: number;
}

const sprung = (d: number) => (j: Info, v: Info) => (j?.punkte ?? 0) - (v?.punkte ?? 0) === d;

export const PLAENE: Record<string, BildPlan> = {
  stapeln: {
    alt: 'game10-spiel.png',
    altName: 'game10',
    // perfekte Landung (+2), wenn der Stapel schon hoch ist und die Kamera mitgefahren ist
    moment: (j, v) => sprung(2)(j, v) && (j?.punkte ?? 0) >= Number(process.env.AB_PUNKTE ?? 24),
    nach: Number(process.env.NACH ?? 4),
  },
  stopp: {
    alt: 'game1-spiel.png',
    altName: 'game1',
    // perfekter Stopp (Punkte +2) ab dem 4. Block, dann ein paar Schritte für Funken und Welle
    moment: (j, v) =>
      sprung(2)(j, v) && ((j as { spiel?: { gestoppt?: number } })?.spiel?.gestoppt ?? 0) >= Number(process.env.AUFPRALL ?? 4),
    nach: Number(process.env.NACH ?? 5),
  },
  fangmich: {
    alt: 'game15-spiel.png',
    altName: 'game15',
    // schneller Fang (Punkte +2), wenn schon ein paar Punkte da sind; danach Funken und Welle ausbreiten lassen
    moment: (j, v) => sprung(2)(j, v) && (j?.punkte ?? 0) >= 6,
    nach: Number(process.env.NACH ?? 7),
  },
  schnelltaste: {
    alt: 'game2-spiel.png',
    altName: 'game2',
    // schneller Druck (Punkte +3) ab 9 Punkten, kurz danach (Funken, Welle, Feld leuchtet)
    moment: (j, v) => sprung(3)(j, v) && (j?.punkte ?? 0) >= Number(process.env.AB_PUNKTE ?? 9),
    nach: Number(process.env.NACH ?? 5),
  },
  klickjagd: {
    alt: 'game5-spiel.png',
    altName: 'game5',
    // schneller Treffer, wenn schon ein paar Punkte da sind; kurz nachdem das nächste Ziel aufgetaucht ist
    moment: (j, v) => sprung(2)(j, v) && (j?.punkte ?? 0) >= 12,
    nach: Number(process.env.NACH ?? 34),
  },
  springen: {
    alt: 'game13-spiel.png',
    altName: 'game13',
    // Münze hoch über einem Hindernis geholt (fliegt zum Zähler), Läufer noch in der Luft
    moment: (j, v) =>
      ((j as { gesammelt?: number })?.gesammelt ?? 0) > ((v as { gesammelt?: number })?.gesammelt ?? 0) &&
      ((j as { gesammelt?: number })?.gesammelt ?? 0) >= Number(process.env.AB_MUENZEN ?? 2),
    nach: Number(process.env.NACH ?? 7),
  },
  ausweichen: {
    alt: 'game11-spiel.png',
    altName: 'game11',
    // Münze in der freien Spur zwischen den Steinen geholt, ab 5 Punkten (zeigt die neue Münz-Regel; höchstens 6 je Runde, alle früh)
    moment: (j, v) =>
      ((j as { spiel?: { geholt?: number } })?.spiel?.geholt ?? 0) > ((v as { spiel?: { geholt?: number } })?.spiel?.geholt ?? 0) &&
      (j?.punkte ?? 0) >= 5,
    nach: Number(process.env.NACH ?? 4),
  },
  spurwechsel: {
    alt: 'game9-spiel.png',
    altName: 'game9',
    // Münze geholt (Punkte +1 ohne Reihe), wenn schon ein paar Punkte da sind
    moment: (j, v) =>
      sprung(1)(j, v) && (j?.punkte ?? 0) >= Number(process.env.AB_PUNKTE ?? 8) &&
      ((j as { spiel?: { muenzen?: number } })?.spiel?.muenzen ?? 0) > ((v as { spiel?: { muenzen?: number } })?.spiel?.muenzen ?? 0),
    nach: Number(process.env.NACH ?? 4),
  },
  merken: {
    alt: 'game3-spiel.png',
    altName: 'game3',
    // Folge der Länge 7 geschafft (nach dem ersten verlorenen Leben): Felder leuchten grün, Funken, Welle
    moment: (j, v) => sprung(Number(process.env.SPRUNG ?? 7))(j, v),
    nach: Number(process.env.NACH ?? 8),
  },
  auffangen: {
    alt: 'game4-spiel.png',
    altName: 'game4',
    // Fang, wenn schon ein paar Punkte da sind und noch eine Kugel fällt; kurz danach: Funken, Welle, Popup
    moment: (j, v) =>
      (j?.punkte ?? 0) > (v?.punkte ?? 0) && (j?.punkte ?? 0) >= 10 && ((j as { spiel?: { kugeln?: unknown[] } })?.spiel?.kugeln?.length ?? 0) >= 1,
    nach: Number(process.env.NACH ?? 6),
  },
  farbwort: {
    alt: 'game16-spiel.png',
    altName: 'game16',
    // schnell richtig (Punkte +2), wenn schon ein paar Punkte da sind; kurz danach: Feld leuchtet, Funken, Stern
    moment: (j, v) => sprung(2)(j, v) && (j?.punkte ?? 0) >= 10,
    nach: Number(process.env.NACH ?? 5),
  },
  luecken: {
    alt: 'game7-spiel.png',
    altName: 'game7',
    // Stelle gelöst ab 8 Punkten, während schon eine Lücke offen ist (Rahmen, Deckel, Funken)
    moment: (j, v) =>
      sprung(1)(j, v) &&
      (j?.punkte ?? 0) >= Number(process.env.AB_PUNKTE ?? 8) &&
      ((j as { spiel?: { stellen?: { zustand: string }[] } })?.spiel?.stellen ?? []).some((s) => s.zustand === 'offen'),
    nach: Number(process.env.NACH ?? 4),
  },
  schloss: {
    alt: 'game12-spiel.png',
    altName: 'game12',
    // Schloss springt auf (Punkte steigen) ab dem 3. Schloss, kurz danach: Bügel oben, Funken, Welle
    moment: (j, v) =>
      (j?.punkte ?? 0) > (v?.punkte ?? 0) && ((j as { spiel?: { nr?: number } })?.spiel?.nr ?? 0) >= 3,
    nach: Number(process.env.NACH ?? 8),
  },
  anders: {
    alt: 'game6-spiel.png',
    altName: 'game6',
    // gefunden (+2 oder +3) ab Runde 6: viele Formen, Lösung springt auf
    moment: (j, v) =>
      (j?.punkte ?? 0) - (v?.punkte ?? 0) >= 2 && ((j as { spiel?: { runde?: number } })?.spiel?.runde ?? 0) >= Number(process.env.AB_RUNDE ?? 5),
    nach: Number(process.env.NACH ?? 4),
  },
};

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..');
const ziel = join(wurzel, 'bilder');
mkdirSync(ziel, { recursive: true });

const server = await createServer({ root: wurzel, logLevel: 'error', server: { port: 5192, strictPort: false } });
await server.listen();
const basis = server.resolvedUrls?.local[0] ?? 'http://localhost:5192/';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
const fehler: string[] = [];
page.on('pageerror', (e) => fehler.push(e.message));
const seed = process.env.SEED ?? '1';

async function vorherNachher(id: string, plan: BildPlan, spielPng: Buffer, titel: string): Promise<void> {
  const alt = join(wurzel, 'bilder', 'vorher', plan.alt);
  if (!existsSync(alt)) return;
  const v = await browser.newPage({ viewport: { width: 1400, height: 500 }, deviceScaleFactor: 1 });
  await v.setContent(`<html><body style="margin:0;background:#0E1020;color:#F2F4FF;font:bold 22px sans-serif">
    <div style="display:inline-flex;gap:24px;padding:24px;align-items:flex-start">
      <figure style="margin:0"><img id="a" style="height:360px;display:block;background:#fff" src="data:image/png;base64,${readFileSync(alt).toString('base64')}"><figcaption style="padding-top:8px">vorher (${plan.altName}, 2020)</figcaption></figure>
      <figure style="margin:0"><img id="b" style="height:360px;width:640px;display:block" src="data:image/png;base64,${spielPng.toString('base64')}"><figcaption style="padding-top:8px">nachher (${titel})</figcaption></figure>
    </div></body></html>`);
  await v.waitForFunction(() => [...document.images].every((i) => i.complete));
  const box = await v.evaluate(() => {
    const d = document.querySelector('div')!.getBoundingClientRect();
    return { width: Math.ceil(d.width), height: Math.ceil(d.height) };
  });
  await v.setViewportSize({ width: Math.max(box.width, 700), height: box.height });
  writeFileSync(join(ziel, `${id}-vorher-nachher.png`), await v.screenshot({ fullPage: true }));
  await v.close();
}

async function spielBilder(p: Page, id: string, plan: BildPlan): Promise<void> {
  const q = `?spiel=${id}&standbild&seed=${seed}&leer&auto=demo`;
  await oeffnen(p, basis, q);
  await schritte(p, 30);
  await p.screenshot({ path: join(ziel, `${id}-titel.png`) });

  await spielStarten(p);
  let vorher: Info = (await info(p)) as Info;
  await bis(
    p,
    (i) => {
      const t = plan.moment(i as Info, vorher);
      vorher = i as Info;
      return t;
    },
    6000,
    1,
  );
  await schritte(p, plan.nach);
  const spielPng = await p.screenshot({ path: join(ziel, `${id}-spiel.png`) });

  await bis(p, (i) => i?.phase === 'ende', 60 * 200, 10); // endlose Spiele: bis 200 s
  await schritte(p, 150);
  await p.screenshot({ path: join(ziel, `${id}-ende.png`) });
  await vorherNachher(id, plan, spielPng, SPIELE.find((s) => s.id === id)?.titel ?? id);
}

const gewuenscht = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const ids = gewuenscht.length ? gewuenscht : Object.keys(PLAENE);
for (const id of ids) {
  const plan = PLAENE[id];
  if (!plan) {
    console.error(`Kein Bildplan für „${id}“ in pruefung/bilder.ts`);
    process.exit(1);
  }
  await spielBilder(page, id, plan);
}

await oeffnen(page, basis, '?muster&standbild&seed=1');
await schritte(page, Number(process.env.MUSTER ?? 48));
await page.screenshot({ path: join(ziel, 'musterszene.png') });

const bogen = join(wurzel, 'pruefung-ergebnis', 'kontaktbogen.png');
if (existsSync(bogen)) copyFileSync(bogen, join(ziel, 'kontaktbogen.png'));

await browser.close();
await server.close();
if (fehler.length) {
  console.error(fehler.join('\n'));
  process.exit(1);
}
console.log('Bilder in', ziel, '·', ids.join(', '));
