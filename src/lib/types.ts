// Tipe domain bersama (PRD §6.2)

export type Subtes = "TWK" | "TIU" | "TKP";
export type Tingkat = "mudah" | "sedang" | "sulit";
export type Keyakinan = "yakin" | "ragu" | "menebak";
export type Mode = "belajar" | "simulasi" | "kelemahan" | "drill";
export type SumberSoal = "bank" | "generator";

/** Hitungan: konsep, hitung. Pengetahuan (TWK): lupa, tertukar. Penalaran (TIU verbal/figural): aturan, pola, simpul. */
export type PenyebabUmum =
  | "konsep" | "hitung"
  | "lupa" | "tertukar"
  | "aturan" | "pola" | "simpul"
  | "baca" | "pengecoh" | "waktu";
export type PenyebabTkp = "tkp_prioritas" | "tkp_pasif" | "tkp_kaku" | "tkp_situasi";
export type PenyebabSalah = PenyebabUmum | PenyebabTkp;

export interface Opsi {
  id: string;
  teks?: string;
  svg?: string;
  /** TWK/TIU: 5 atau 0. TKP: 1–5. */
  skor: number;
  /** Nama kesalahan umum yang diwakili pengecoh ini, mis. "diskonDijumlahkan". */
  pengecoh_id?: string;
}

export interface Question {
  id: string;
  versi: number;
  subtes: Subtes;
  topik: string;
  subtopik: string;
  model_id: string;
  kerangka_id?: string;
  tingkat: Tingkat;
  teks: string;
  gambar_svg?: string;
  opsi: Opsi[];
  pembahasan: string;
  cara_cepat: string;
  jebakan: string;
  kata_kunci?: string[];
  rujukan?: string;
  waktu_target_detik: number;
}

/** Soal dari generator: bentuk sama dengan Question + asal-usul untuk reproduksi. */
export interface GeneratedQuestion extends Question {
  sumber: "generator";
  template_id: string;
  template_versi: number;
  seed: number;
  /** Data mentah soal yang dibaca solver independen. */
  data: Record<string, unknown>;
}

export type AnyQuestion = Question | GeneratedQuestion;

export function isGenerated(q: AnyQuestion): q is GeneratedQuestion {
  return (q as GeneratedQuestion).sumber === "generator";
}

export interface ModelSoal {
  id: string;
  subtes: Subtes;
  aspek: string;
  nama: string;
  sumber: "R" | "FR" | "A";
  cara_cepat_inti: string;
  jebakan_umum: string[];
  punya_generator: boolean;
}

export interface Package {
  id: string;
  nomor: number;
  nama: string;
  jenis: "latihan" | "tryout";
  durasi_menit: number;
  soal_ids: string[];
  blueprint_versi?: "A" | "B";
}

/** Rujukan soal dalam sesi: soal bank, atau soal generator (template + seed). */
export type ItemRef =
  | { sumber: "bank"; question_id: string }
  | { sumber: "generator"; template_id: string; seed: number };

/** Satu baris AttemptAnswer (disimpan di Supabase / localStorage). */
export interface AttemptAnswer {
  id: string;
  attempt_id: string;
  /** Indeks soal di dalam sesi (0-based). */
  nomor: number;
  sumber_soal: SumberSoal;
  question_id?: string;
  question_versi?: number;
  template_id?: string;
  template_versi?: number;
  seed?: number;
  model_id: string;
  subtes: Subtes;
  topik: string;
  opsi_dipilih_id: string | null;
  skor: number;
  benar: boolean;
  urutan_opsi_ditampilkan: string[];
  keyakinan: Keyakinan | null;
  ditandai_ragu: boolean;
  waktu_detik: number;
  waktu_target_detik: number;
  jumlah_kunjungan: number;
  pertama_dibuka_at: string | null;
  terakhir_diubah_at: string | null;
  penyebab_salah: PenyebabSalah | null;
  penyebab_disarankan: PenyebabSalah | null;
  pertama_kali: boolean;
  dijawab_at: string | null;
  /** Diisi store setiap baris berubah; dasar sinkronisasi last-write-wins. */
  updated_at?: string;
}

export interface Attempt {
  id: string;
  package_id: string | null;
  model_id_drill: string | null;
  mode: Mode;
  mulai_at: string;
  selesai_at: string | null;
  batas_waktu_at: string | null;
  skor_twk: number | null;
  skor_tiu: number | null;
  skor_tkp: number | null;
  status: "berjalan" | "selesai";
  /** Judul sesi untuk ditampilkan (nama paket / model). */
  judul: string;
  /** Daftar soal sesi; seed generator tersimpan di sini agar sesi bisa dilanjutkan. */
  items: ItemRef[];
  /** Urutan id opsi yang ditampilkan per soal (acak saat sesi dibuat). */
  urutan_opsi: string[][];
  /** pertama_kali per soal, ditentukan saat sesi dibuat. */
  baru: boolean[];
  updated_at?: string;
}

export interface Settings {
  ambang_twk: number;
  ambang_tiu: number;
  ambang_tkp: number;
  ambang_hari_belajar_menit: number;
  /** Profil peserta (opsional, untuk sapaan dan hitung mundur di Beranda). */
  nama_peserta: string;
  target_formasi: string;
  /** YYYY-MM-DD, kosong bila belum ditentukan. */
  tanggal_ujian: string;
  /** Target hari belajar per minggu. */
  target_hari_minggu: number;
  updated_at?: string;
}

export const DEFAULT_SETTINGS: Settings = {
  ambang_twk: 65,
  ambang_tiu: 80,
  ambang_tkp: 166,
  ambang_hari_belajar_menit: 20,
  nama_peserta: "",
  target_formasi: "",
  tanggal_ujian: "",
  target_hari_minggu: 4,
};
