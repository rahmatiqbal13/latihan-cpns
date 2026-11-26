// Penilaian SKD (PRD §2, §4.3 D)
import type { AnyQuestion, Settings, Subtes } from "./types";

export const NILAI_MAKS: Record<Subtes, number> = { TWK: 150, TIU: 175, TKP: 225 };

/** Skor satu jawaban. null = kosong → 0. */
export function skorJawaban(q: AnyQuestion, opsiId: string | null): number {
  if (opsiId == null) return 0;
  return q.opsi.find((o) => o.id === opsiId)?.skor ?? 0;
}

/** Benar = skor maksimal (5) untuk semua subtes. */
export function isBenar(q: AnyQuestion, opsiId: string | null): boolean {
  return skorJawaban(q, opsiId) === 5;
}

export function opsiKunci(q: AnyQuestion): string {
  return q.opsi.reduce((a, b) => (b.skor > a.skor ? b : a)).id;
}

export interface HasilSubtes {
  subtes: Subtes;
  skor: number;
  maks: number;
  ambang: number;
  lulus: boolean;
  selisih: number;
}

export function hitungSkor(
  items: { q: AnyQuestion; opsiId: string | null }[],
  settings: Settings,
): { per: HasilSubtes[]; total: number; lulusSemua: boolean } {
  const ambang: Record<Subtes, number> = {
    TWK: settings.ambang_twk,
    TIU: settings.ambang_tiu,
    TKP: settings.ambang_tkp,
  };
  const skor: Record<Subtes, number> = { TWK: 0, TIU: 0, TKP: 0 };
  for (const { q, opsiId } of items) skor[q.subtes] += skorJawaban(q, opsiId);
  const per = (["TWK", "TIU", "TKP"] as Subtes[]).map((s) => ({
    subtes: s,
    skor: skor[s],
    maks: NILAI_MAKS[s],
    ambang: ambang[s],
    lulus: skor[s] >= ambang[s],
    selisih: skor[s] - ambang[s],
  }));
  return {
    per,
    total: per.reduce((n, p) => n + p.skor, 0),
    lulusSemua: per.every((p) => p.lulus),
  };
}
