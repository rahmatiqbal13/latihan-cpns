// Utilitas bersama untuk template generator TIU numerik.
import type { GeneratedQuestion, Opsi, Tingkat } from "@/lib/types";
import { mulberry32, shuffle, type Rng } from "@/lib/rng";

export interface Template {
  id: string; // = model_id
  versi: number;
  nama: string;
  generate(seed: number): GeneratedQuestion;
  /** Solver independen: menghitung ulang teks jawaban benar dari q.data. */
  solve(q: GeneratedQuestion): string;
  /** Khusus deret: prediksi suku berikutnya menurut pola lain yang juga cocok. */
  alternatifPola?(q: GeneratedQuestion): string[];
}

export interface Kandidat {
  teks: string;
  pengecoh_id?: string;
}

export const fmt = (n: number) => n.toLocaleString("id-ID");
export const rupiah = (n: number) => `Rp${fmt(n)}`;

/**
 * Menyusun 5 opsi unik: 1 kunci + pengecoh bernama + pengisi.
 * Mengembalikan null bila tidak bisa mendapat 5 opsi unik (generator lalu mencoba ulang).
 */
export function susunOpsi(
  rng: Rng,
  kunci: string,
  pengecoh: Kandidat[],
  pengisi: string[],
): Opsi[] | null {
  const terpakai = new Set<string>([kunci]);
  const list: Kandidat[] = [{ teks: kunci }];
  for (const k of [...pengecoh, ...pengisi.map((t) => ({ teks: t }))]) {
    if (list.length === 5) break;
    if (terpakai.has(k.teks)) continue;
    terpakai.add(k.teks);
    list.push(k);
  }
  if (list.length < 5) return null;
  const ids = ["a", "b", "c", "d", "e"];
  return shuffle(rng, list).map((k, i) => ({
    id: ids[i],
    teks: k.teks,
    skor: k.teks === kunci ? 5 : 0,
    ...(k.pengecoh_id ? { pengecoh_id: k.pengecoh_id } : {}),
  }));
}

/** Kerangka GeneratedQuestion. */
export function base(
  t: { id: string; versi: number },
  seed: number,
  f: {
    topik: string;
    subtopik: string;
    tingkat: Tingkat;
    teks: string;
    opsi: Opsi[];
    pembahasan: string;
    cara_cepat: string;
    jebakan: string;
    waktu_target_detik: number;
    kata_kunci?: string[];
    data: Record<string, unknown>;
  },
): GeneratedQuestion {
  return {
    id: `${t.id}#${seed}`,
    versi: t.versi,
    subtes: "TIU",
    model_id: t.id,
    sumber: "generator",
    template_id: t.id,
    template_versi: t.versi,
    seed,
    ...f,
  };
}

/**
 * Jalankan builder berulang dengan rng yang sama sampai lolos (deterministik per seed).
 */
export function cobaSampai<T>(seed: number, build: (rng: Rng) => T | null): T {
  const rng = mulberry32(seed);
  for (let i = 0; i < 500; i++) {
    const r = build(rng);
    if (r) return r;
  }
  throw new Error(`Generator gagal untuk seed ${seed}`);
}

// ---------- Solver pola deret (independen dari generator) ----------

export function polaSelisih(xs: number[]): number | null {
  // Selisih bertingkat: cari tingkat konstan dengan minimal 3 nilai.
  let level = xs;
  const stack: number[][] = [xs];
  while (level.length >= 3) {
    const d = level.slice(1).map((v, i) => v - level[i]);
    stack.push(d);
    if (d.length >= 3 && d.every((v) => v === d[0])) {
      // Ekstrapolasi dari bawah ke atas.
      let next = d[0];
      for (let k = stack.length - 2; k >= 0; k--) next = stack[k][stack[k].length - 1] + next;
      return next;
    }
    level = d;
  }
  return null;
}

export function polaLinear(xs: number[]): number | null {
  // t[i+1] = a·t[i] + b dengan a, b bulat, a ∉ {0,1}.
  if (xs.length < 4) return null;
  const [x0, x1, x2] = xs;
  if (x1 === x0) return null;
  const a = (x2 - x1) / (x1 - x0);
  if (!Number.isInteger(a) || a === 0 || a === 1) return null;
  const b = x1 - a * x0;
  for (let i = 0; i + 1 < xs.length; i++) if (xs[i + 1] !== a * xs[i] + b) return null;
  return a * xs[xs.length - 1] + b;
}

export function polaSelang(xs: number[]): number | null {
  // Dua deret aritmetika diselang-seling, masing-masing minimal 3 suku.
  const ganjil = xs.filter((_, i) => i % 2 === 0);
  const genap = xs.filter((_, i) => i % 2 === 1);
  if (ganjil.length < 3 || genap.length < 3) return null;
  const ar = (s: number[]) => s.slice(1).every((v, i) => v - s[i] === s[1] - s[0]);
  if (!ar(ganjil) || !ar(genap)) return null;
  const s = xs.length % 2 === 0 ? ganjil : genap;
  return s[s.length - 1] + (s[1] - s[0]);
}

export function polaRasio(xs: number[]): number | null {
  if (xs[0] === 0) return null;
  const r = xs[1] / xs[0];
  if (!Number.isInteger(r) || Math.abs(r) < 2) return null;
  for (let i = 0; i + 1 < xs.length; i++) if (xs[i + 1] !== xs[i] * r) return null;
  return xs[xs.length - 1] * r;
}

export function polaFibonacci(xs: number[]): number | null {
  if (xs.length < 4) return null;
  for (let i = 2; i < xs.length; i++) if (xs[i] !== xs[i - 1] + xs[i - 2]) return null;
  return xs[xs.length - 1] + xs[xs.length - 2];
}

export const SEMUA_POLA = { polaSelisih, polaLinear, polaSelang, polaRasio, polaFibonacci };

/** Prediksi dari semua pola yang cocok (dipakai untuk uji ambiguitas). */
export function prediksiSemuaPola(xs: number[]): number[] {
  return Object.values(SEMUA_POLA)
    .map((f) => f(xs))
    .filter((v): v is number => v != null);
}

/** True bila setiap pola alternatif yang cocok menunjuk ke kunci atau ke nilai di luar opsi. */
export function tidakAmbigu(xs: number[], kunci: number, opsi: number[]): boolean {
  return prediksiSemuaPola(xs).every((p) => p === kunci || !opsi.includes(p));
}

export function teksDeret(xs: number[]): string {
  return `${xs.map(fmt).join(", ")}, …`;
}
