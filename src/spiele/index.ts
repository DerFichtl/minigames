import type { MiniSpiel } from '../kern/spiel';
import { anders } from './anders';
import { auffangen } from './auffangen';
import { ausweichen } from './ausweichen';
import { fangmich } from './fangmich';
import { farbwort } from './farbwort';
import { klickjagd } from './klickjagd';
import { merken } from './merken';
import { schloss } from './schloss';
import { schnelltaste } from './schnelltaste';
import { luecken } from './luecken';
import { springen } from './springen';
import { spurwechsel } from './spurwechsel';
import { stapeln } from './stapeln';
import { stopp } from './stopp';

/** Alle Spiele (Reihenfolge wie in ERHEBUNG.md). */
export const SPIELE: MiniSpiel[] = [stapeln, stopp, schnelltaste, fangmich, klickjagd, springen, spurwechsel, ausweichen, auffangen, merken, farbwort, luecken, schloss, anders];

export function spielMitId(id: string | null): MiniSpiel | undefined {
  return SPIELE.find((s) => s.id === id);
}
