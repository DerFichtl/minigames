/**
 * Übergang T-104 (endlos mit Leben): Spiele in dieser Liste sind noch nicht umgebaut und werden nach den alten Regeln
 * geprüft (Runde 10–60 s, k.leben nicht nötig). Wer ein Spiel umbaut, nimmt seine id hier heraus.
 * Ist die Liste leer, kann die Datei weg.
 */
export const NOCH_ALT = new Set<string>([
  'stapeln',
  'stopp',
  'schnelltaste',
  'fangmich',
  'klickjagd',
  'springen',
  'spurwechsel',
  'ausweichen',
  'auffangen',
  'merken',
  'farbwort',
  'luecken',
  'anders',
  'schloss',
]);
