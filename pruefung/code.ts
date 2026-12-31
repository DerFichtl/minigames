import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { MiniSpiel } from '../src/kern/spiel';
import { NOCH_ALT } from './endlos';

export interface Befund {
  teil: 'code' | 'lauf' | 'bild';
  ort: string;
  text: string;
}

function dateien(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...dateien(p));
    else if (/\.ts$/.test(n) && !/\.test\.ts$/.test(n)) out.push(p);
  }
  return out;
}

/** Kommentare entfernen, damit Regeln nur echten Code treffen */
function ohneKommentare(s: string): string {
  return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

/** Teil 1: Code-Regeln (Konzept 10.1) */
export function codeRegeln(wurzel: string, spiele: MiniSpiel[]): Befund[] {
  const befunde: Befund[] = [];
  const src = join(wurzel, 'src');
  for (const datei of dateien(src)) {
    const rel = relative(wurzel, datei).split(sep).join('/');
    const code = ohneKommentare(readFileSync(datei, 'utf8'));
    const zeilen = code.split('\n');
    const melde = (re: RegExp, text: string) =>
      zeilen.forEach((z, i) => {
        if (re.test(z)) befunde.push({ teil: 'code', ort: `${rel}:${i + 1}`, text });
      });
    if (rel !== 'src/kern/palette.ts') {
      melde(/#[0-9a-fA-F]{3,8}\b/, 'Farbwert außerhalb von palette.ts');
      melde(/\b(rgba?|hsla?)\s*\(/, 'Farbwert außerhalb von palette.ts');
    }
    // Figur-Farben (Violett, Orange …) nur für Figur und Schrank
    const figurErlaubt = rel === 'src/kern/palette.ts' || rel === 'src/kern/figur.ts' || rel.startsWith('src/schrank/') || rel === 'src/muster/figurbogen.ts';
    if (!figurErlaubt) melde(/\b(FIGUR_PALETTE|figurRgb|figurHelligkeit)\b/, 'Figur-Farben außerhalb von Figur/Schrank');
    if (rel !== 'src/kern/huelle.ts') {
      melde(/\b(fillText|strokeText)\s*\(|\.font\s*=/, 'Schrift außerhalb der Hülle');
    }
    melde(/Math\.random\s*\(/, 'Math.random statt k.zufall');
    if (rel.startsWith('src/spiele/')) {
      melde(/addEventListener|\bonkey|keydown|keyup|KeyboardEvent|PointerEvent|MouseEvent/, 'eigene Eingabe-Ereignisse im Spiel');
      melde(/\bdocument\.|\bwindow\./, 'Spiel greift auf document/window zu');
    }
  }
  for (const s of spiele) {
    const ort = `Spiel ${s.id}`;
    if (!s.titel?.trim()) befunde.push({ teil: 'code', ort, text: 'Titel fehlt' });
    const regel = s.regel?.trim() ?? '';
    if (!regel) befunde.push({ teil: 'code', ort, text: 'Regel fehlt' });
    else if ((regel.match(/[.!?]/g) ?? []).length > 1 || !/[.!?]$/.test(regel))
      befunde.push({ teil: 'code', ort, text: `Regel ist nicht genau ein Satz: „${regel}“` });
    if (regel.length > 70) befunde.push({ teil: 'code', ort, text: 'Regel länger als 70 Zeichen' });
    if (s.steuerung !== undefined && (!s.steuerung.trim() || s.steuerung.length > 44))
      befunde.push({ teil: 'code', ort, text: 'Steuerung leer oder länger als 44 Zeichen' });
    const st = s.sterne;
    if (!Array.isArray(st) || st.length !== 3 || !(st[0] > 0 && st[0] < st[1] && st[1] < st[2]))
      befunde.push({ teil: 'code', ort, text: 'Sterne-Schwellen fehlen oder steigen nicht' });
    if (s.muenzen !== undefined && !(Number.isInteger(s.muenzen) && s.muenzen >= 1 && s.muenzen <= 6))
      befunde.push({ teil: 'code', ort, text: 'Münzen je Runde: 1 bis 6 (oder keine Angabe)' });
    // T-104: jedes Spiel nutzt die Leben (außer noch nicht umgebaute, siehe pruefung/endlos.ts)
    if (!NOCH_ALT.has(s.id)) {
      const ordner = join(src, 'spiele', s.id);
      let quelltext = '';
      try {
        quelltext = dateien(ordner).map((d) => ohneKommentare(readFileSync(d, 'utf8'))).join('\n');
      } catch {
        /* Ordner heißt anders: dann unten Befund */
      }
      if (!/\bleben\.verlieren\s*\(/.test(quelltext)) befunde.push({ teil: 'code', ort, text: 'nutzt k.leben nicht (T-104)' });
    }
    if (!s.eingaben?.length || s.eingaben.length > 2)
      befunde.push({ teil: 'code', ort, text: 'Eingaben: eine oder zwei nötig' });
  }
  return befunde;
}
