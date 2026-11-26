// Penyusun sesi drill: n soal dari satu template, tanpa soal identik dalam satu sesi.
import { TEMPLATES } from "@content/templates";
import { mulberry32 } from "./rng";
import type { GeneratedQuestion } from "./types";

/** Seed per soal ditentukan dari seedSesi → sesi bisa dilanjutkan/diulang persis. */
export function seedsDrill(templateId: string, n: number, seedSesi: number): number[] {
  const t = TEMPLATES[templateId];
  if (!t) throw new Error(`Template tidak dikenal: ${templateId}`);
  const rng = mulberry32(seedSesi);
  const seeds: number[] = [];
  const teks = new Set<string>();
  for (let i = 0; i < n * 50 && seeds.length < n; i++) {
    const s = Math.floor(rng() * 2 ** 31);
    const q = t.generate(s);
    if (teks.has(q.teks)) continue;
    teks.add(q.teks);
    seeds.push(s);
  }
  return seeds;
}

export function soalDariSeed(templateId: string, seed: number): GeneratedQuestion {
  return TEMPLATES[templateId].generate(seed);
}
