// Penyebab salah (PRD §4.3 N)
import type { PenyebabSalah, PenyebabTkp, PenyebabUmum, Subtes } from "./types";

export const PENYEBAB_UMUM: { id: PenyebabUmum; label: string; hint: string }[] = [
  { id: "konsep", label: "Belum paham konsep", hint: "Tidak tahu cara mengerjakan" },
  { id: "hitung", label: "Salah hitung", hint: "Cara benar, eksekusi salah" },
  { id: "baca", label: "Salah baca soal", hint: "Melewatkan kata kunci" },
  { id: "pengecoh", label: "Terjebak pengecoh", hint: "Tertarik ke opsi yang terlihat benar" },
  { id: "waktu", label: "Kehabisan waktu / menebak", hint: "" },
];

export const PENYEBAB_TKP: { id: PenyebabTkp; label: string; hint: string }[] = [
  { id: "tkp_prioritas", label: "Salah menilai prioritas", hint: "" },
  { id: "tkp_pasif", label: "Terlalu pasif", hint: "" },
  { id: "tkp_kaku", label: "Terlalu ikut aturan tanpa solusi", hint: "" },
  { id: "tkp_situasi", label: "Salah baca situasi", hint: "" },
];

export function pilihanPenyebab(subtes: Subtes) {
  return subtes === "TKP" ? PENYEBAB_TKP : PENYEBAB_UMUM;
}

/** Saran otomatis: opsi yang dipilih adalah pengecoh bernama → "Terjebak pengecoh". */
export function sarankanPenyebab(
  subtes: Subtes,
  pengecohId: string | undefined,
): PenyebabSalah | null {
  if (subtes === "TKP") return null;
  return pengecohId ? "pengecoh" : null;
}

export const TINDAKAN: Record<PenyebabUmum, string> = {
  konsep: "Buka kartu strategi model soal ini.",
  hitung: "Drill model ini dengan target waktu normal.",
  baca: "Perhatikan kata kunci soal yang terlewat.",
  pengecoh: "Baca bagian \"Jebakan umum\" di kartu model.",
  waktu: "Buka kartu \"Strategi waktu SKD\".",
};

export function labelPenyebab(id: PenyebabSalah): string {
  return [...PENYEBAB_UMUM, ...PENYEBAB_TKP].find((p) => p.id === id)?.label ?? id;
}
