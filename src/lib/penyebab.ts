// Penyebab salah (PRD §4.3 N). Pilihan mengikuti jenis soal: soal hafalan TWK tidak ditawari "Salah hitung".
import { MODEL_BY_ID } from "./content";
import type { PenyebabSalah, PenyebabTkp, PenyebabUmum, Subtes } from "./types";

export type JenisSoal = "hitungan" | "pengetahuan" | "penalaran" | "tkp";

type Pilihan<T extends string> = { id: T; label: string; hint: string };

// Penyebab bersama: id sama di semua jenis agar tetap bisa dibandingkan lintas subtes.
const BACA: Pilihan<"baca"> = { id: "baca", label: "Salah baca soal", hint: "Melewatkan kata kunci, mis. \"kecuali\" atau \"bukan\"" };
const PENGECOH: Pilihan<"pengecoh"> = { id: "pengecoh", label: "Terjebak pengecoh", hint: "Tertarik ke opsi yang terlihat benar" };
const WAKTU: Pilihan<"waktu"> = { id: "waktu", label: "Kehabisan waktu / menebak", hint: "" };

export const PENYEBAB_HITUNGAN: Pilihan<PenyebabUmum>[] = [
  { id: "konsep", label: "Belum paham konsep", hint: "Tidak tahu cara mengerjakan" },
  { id: "hitung", label: "Salah hitung", hint: "Cara benar, eksekusi salah" },
  BACA,
  PENGECOH,
  WAKTU,
];

export const PENYEBAB_PENGETAHUAN: Pilihan<PenyebabUmum>[] = [
  { id: "lupa", label: "Belum tahu / lupa materi", hint: "Materinya belum dipelajari atau tidak teringat" },
  { id: "tertukar", label: "Tertukar dengan fakta mirip", hint: "Pasal, tahun, tokoh, atau lembaga yang mirip" },
  BACA,
  PENGECOH,
  WAKTU,
];

export const PENYEBAB_PENALARAN: Pilihan<PenyebabUmum>[] = [
  { id: "aturan", label: "Belum paham pola / aturan", hint: "Tidak tahu cara menyelesaikan" },
  { id: "pola", label: "Salah menangkap hubungan / pola", hint: "Cara benar, penerapan keliru" },
  { id: "simpul", label: "Salah menarik kesimpulan", hint: "Kesimpulan melampaui yang dinyatakan premis" },
  BACA,
  PENGECOH,
  WAKTU,
];

export const PENYEBAB_TKP: Pilihan<PenyebabTkp>[] = [
  { id: "tkp_prioritas", label: "Salah menilai prioritas", hint: "" },
  { id: "tkp_pasif", label: "Terlalu pasif", hint: "" },
  { id: "tkp_kaku", label: "Terlalu ikut aturan tanpa solusi", hint: "" },
  { id: "tkp_situasi", label: "Salah baca situasi", hint: "" },
];

const PER_JENIS: Record<JenisSoal, Pilihan<PenyebabSalah>[]> = {
  hitungan: PENYEBAB_HITUNGAN,
  pengetahuan: PENYEBAB_PENGETAHUAN,
  penalaran: PENYEBAB_PENALARAN,
  tkp: PENYEBAB_TKP,
};

/** Semua penyebab (tanpa duplikat), untuk label dan statistik lintas jenis. */
export const SEMUA_PENYEBAB: Pilihan<PenyebabSalah>[] = [
  ...new Map(Object.values(PER_JENIS).flat().map((p) => [p.id, p])).values(),
];

// Aspek TIU numerik: nama di model-soal.json ("Numerik") dan nama rinci di blueprint.
const ASPEK_NUMERIK = new Set(["numerik", "berhitung", "deret", "perbandingan kuantitatif", "soal cerita"]);

/** Jenis soal dari subtes + aspek model (atau topik soal bila model tidak dikenal). */
export function jenisSoal(subtes: Subtes, modelId?: string, topik?: string): JenisSoal {
  if (subtes === "TKP") return "tkp";
  if (subtes === "TWK") return "pengetahuan";
  const aspek = (MODEL_BY_ID.get(modelId ?? "")?.aspek ?? topik ?? "").toLowerCase();
  return ASPEK_NUMERIK.has(aspek) ? "hitungan" : "penalaran";
}

export function pilihanPenyebab(subtes: Subtes, modelId?: string, topik?: string) {
  return PER_JENIS[jenisSoal(subtes, modelId, topik)];
}

/** Saran otomatis: opsi yang dipilih adalah pengecoh bernama → "Terjebak pengecoh". */
export function sarankanPenyebab(subtes: Subtes, pengecohId: string | undefined): PenyebabSalah | null {
  if (subtes === "TKP") return null;
  return pengecohId ? "pengecoh" : null;
}

export const TINDAKAN: Record<PenyebabUmum, string> = {
  konsep: "Buka kartu strategi model soal ini.",
  hitung: "Drill model ini dengan target waktu normal.",
  lupa: "Pelajari ulang materinya di kartu strategi model soal ini.",
  tertukar: "Buat tabel pembeda untuk fakta yang mirip, mulai dari \"Jebakan umum\" di kartu model.",
  aturan: "Buka kartu strategi model ini untuk pola dan aturan dasarnya.",
  pola: "Kerjakan soal sejenis; tulis aturan yang Anda temukan sebelum melihat opsi.",
  simpul: "Simpulkan hanya yang pasti dari premis; uji setiap opsi terhadap premis.",
  baca: "Perhatikan kata kunci soal yang terlewat.",
  pengecoh: "Baca bagian \"Jebakan umum\" di kartu model.",
  waktu: "Buka kartu \"Strategi waktu SKD\".",
};

export function labelPenyebab(id: PenyebabSalah): string {
  return SEMUA_PENYEBAB.find((p) => p.id === id)?.label ?? id;
}
