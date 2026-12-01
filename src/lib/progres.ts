// Agregasi progres, status penguasaan, dan hari belajar (PRD §4.3 H, P)
import type { AttemptAnswer, PenyebabSalah } from "./types";

export type StatusPenguasaan = "dikuasai" | "hampir" | "perlu_latihan" | "belum_cukup_data";

export const LABEL_STATUS: Record<StatusPenguasaan, string> = {
  dikuasai: "Dikuasai",
  hampir: "Hampir",
  perlu_latihan: "Perlu latihan",
  belum_cukup_data: "Belum cukup data",
};

export interface Ringkasan {
  jumlah: number;
  akurasiBaru: number | null; // 0–1
  jumlahBaru: number;
  akurasiUlangan: number | null;
  jumlahUlangan: number;
  rataWaktu: number | null;
  rataTarget: number | null;
  benarTapiMenebak: number | null; // proporsi dari jawaban benar
  penyebabTerbanyak: PenyebabSalah | null;
}

const rata = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const akurasi = (xs: AttemptAnswer[]) =>
  xs.length ? xs.filter((a) => a.benar).length / xs.length : null;

/** Hanya jawaban yang benar-benar dijawab/dinilai (kosong di simulasi tetap dihitung salah). */
export function ringkas(answers: AttemptAnswer[]): Ringkasan {
  const baru = answers.filter((a) => a.pertama_kali);
  const ulang = answers.filter((a) => !a.pertama_kali);
  const benar = answers.filter((a) => a.benar);
  const hitung = new Map<PenyebabSalah, number>();
  for (const a of answers) if (a.penyebab_salah) hitung.set(a.penyebab_salah, (hitung.get(a.penyebab_salah) ?? 0) + 1);
  const top = [...hitung.entries()].sort((x, y) => y[1] - x[1])[0];
  return {
    jumlah: answers.length,
    akurasiBaru: akurasi(baru),
    jumlahBaru: baru.length,
    akurasiUlangan: akurasi(ulang),
    jumlahUlangan: ulang.length,
    rataWaktu: rata(answers.map((a) => a.waktu_detik)),
    rataTarget: rata(answers.map((a) => a.waktu_target_detik)),
    benarTapiMenebak: benar.length
      ? benar.filter((a) => a.keyakinan === "menebak").length / benar.length
      : null,
    penyebabTerbanyak: top?.[0] ?? null,
  };
}

/**
 * Status penguasaan model soal.
 * Dikuasai: akurasi baru ≥ 80% dan rata waktu ≤ target, minimal 10 jawaban.
 * Hampir: 60–79%, atau ≥ 80% tapi lebih lambat.  Perlu latihan: < 60%.
 */
export function statusPenguasaan(answers: AttemptAnswer[]): StatusPenguasaan {
  if (answers.length < 10) return "belum_cukup_data";
  const r = ringkas(answers);
  // Jika belum ada soal baru sama sekali, pakai semua jawaban.
  const acc = r.akurasiBaru ?? akurasi(answers) ?? 0;
  const cepat = (r.rataWaktu ?? 0) <= (r.rataTarget ?? 0);
  if (acc < 0.6) return "perlu_latihan";
  if (acc >= 0.8 && cepat) return "dikuasai";
  return "hampir";
}

export function kelompokkan<K extends string>(
  answers: AttemptAnswer[],
  key: (a: AttemptAnswer) => K,
): Map<K, AttemptAnswer[]> {
  const m = new Map<K, AttemptAnswer[]>();
  for (const a of answers) {
    const k = key(a);
    const xs = m.get(k);
    if (xs) xs.push(a);
    else m.set(k, [a]);
  }
  return m;
}

export function distribusiPenyebab(answers: AttemptAnswer[]): Map<PenyebabSalah, number> {
  const m = new Map<PenyebabSalah, number>();
  for (const a of answers) if (a.penyebab_salah) m.set(a.penyebab_salah, (m.get(a.penyebab_salah) ?? 0) + 1);
  return m;
}

// ---------- Hari belajar ----------

/** Tanggal YYYY-MM-DD di zona Asia/Jakarta. */
export function tanggalJakarta(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/** Total detik belajar per tanggal (Asia/Jakarta). */
export function detikPerTanggal(answers: AttemptAnswer[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of answers) {
    if (!a.dijawab_at) continue;
    const t = tanggalJakarta(a.dijawab_at);
    m.set(t, (m.get(t) ?? 0) + a.waktu_detik);
  }
  return m;
}

export function hariBelajar(answers: AttemptAnswer[], ambangMenit: number): Set<string> {
  const out = new Set<string>();
  for (const [t, detik] of detikPerTanggal(answers)) if (detik >= ambangMenit * 60) out.add(t);
  return out;
}

/** Tanggal Senin–Minggu (Asia/Jakarta) dari minggu yang memuat `now`. */
export function tanggalMingguIni(now: Date = new Date()): string[] {
  const hariIni = tanggalJakarta(now.toISOString());
  const d = new Date(`${hariIni}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // 0 = Senin
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(d);
    x.setUTCDate(d.getUTCDate() - dow + i);
    return x.toISOString().slice(0, 10);
  });
}

/** Senin (YYYY-MM-DD) dari minggu yang memuat tanggal YYYY-MM-DD. */
export function awalMinggu(tgl: string): string {
  const d = new Date(`${tgl}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** n tanggal terakhir (YYYY-MM-DD, Asia/Jakarta) berakhir hari ini, urut naik. */
export function tanggalTerakhir(n: number, now: Date = new Date()): string[] {
  const hariIni = new Date(`${tanggalJakarta(now.toISOString())}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const x = new Date(hariIni);
    x.setUTCDate(hariIni.getUTCDate() - (n - 1 - i));
    return x.toISOString().slice(0, 10);
  });
}

/** Tanggal YYYY-MM-DD digeser n hari. */
export function geserHari(tgl: string, n: number): string {
  const d = new Date(`${tgl}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Streak: jumlah hari belajar berturut-turut sampai hari ini (atau kemarin, bila hari ini belum tercapai). */
export function streakHari(hari: Set<string>, now: Date = new Date()): number {
  const d = new Date(`${tanggalJakarta(now.toISOString())}T00:00:00Z`);
  if (!hari.has(d.toISOString().slice(0, 10))) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (hari.has(d.toISOString().slice(0, 10))) {
    n++;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

/** Sisa hari kalender (Asia/Jakarta) sampai tanggal ujian YYYY-MM-DD; null bila belum diisi/tidak valid. */
export function sisaHariUjian(tanggal: string, now: Date = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return null;
  const a = Date.parse(`${tanggalJakarta(now.toISOString())}T00:00:00Z`);
  const b = Date.parse(`${tanggal}T00:00:00Z`);
  return Number.isNaN(b) ? null : Math.round((b - a) / 86_400_000);
}

/** Porsi soal bank (id statis) yang pernah dijawab minimal sekali: 0–1. */
export function kurikulumTuntas(answers: AttemptAnswer[], semuaId: string[]): number {
  if (!semuaId.length) return 0;
  const sudah = new Set(answers.map((a) => a.question_id).filter(Boolean));
  return semuaId.filter((id) => sudah.has(id)).length / semuaId.length;
}
