// Aturan validasi konten (PRD §6.4). Dipakai oleh skrip CLI dan tes.
import type { z } from "zod";
import { BlueprintZ, ModelSoalZ, PackageZ, QuestionZ } from "./schema";

type Q = z.infer<typeof QuestionZ>;
type M = z.infer<typeof ModelSoalZ>;
type P = z.infer<typeof PackageZ>;
type B = z.infer<typeof BlueprintZ>;

export interface Laporan {
  errors: string[];
  warnings: string[];
}

const FIGURAL = /figural/i;

/** Kunci komposisi blueprint: TWK/TKP memakai topik (aspek), TIU memakai subtopik. */
export function kunciBlueprint(q: { subtes: string; topik: string; subtopik: string }): string {
  return q.subtes === "TIU" ? q.subtopik : q.topik;
}

export function validasiSoal(q: Q, models: Map<string, M>): string[] {
  const e: string[] = [];
  const skor = q.opsi.map((o) => o.skor).sort((a, b) => a - b);
  if (q.subtes === "TKP") {
    if (skor.join() !== "1,2,3,4,5") e.push("TKP: skor 1–5 harus muncul tepat sekali masing-masing");
  } else if (skor.join() !== "0,0,0,0,5") {
    e.push(`${q.subtes}: harus tepat satu opsi skor 5 dan empat skor 0`);
  }
  if (new Set(q.opsi.map((o) => o.id)).size !== 5) e.push("id opsi tidak unik");
  if (new Set(q.opsi.map((o) => o.teks ?? o.svg)).size !== 5) e.push("isi opsi tidak unik");
  if (q.subtes === "TWK" && !q.rujukan?.trim()) e.push("TWK wajib punya rujukan");
  if (FIGURAL.test(q.topik) && !q.gambar_svg) e.push("soal figural wajib punya gambar_svg");
  const m = models.get(q.model_id);
  if (!m) e.push(`model_id "${q.model_id}" tidak ada di katalog`);
  else if (m.subtes !== q.subtes) e.push(`model_id ${q.model_id} milik ${m.subtes}, bukan ${q.subtes}`);
  return e;
}

export function validasiSemua(input: {
  models: M[];
  soal: { file: string; items: Q[] }[];
  paket: P[];
  blueprint: B;
}): Laporan {
  const errors: string[] = [];
  const warnings: string[] = [];
  const models = new Map(input.models.map((m) => [m.id, m]));
  if (models.size !== input.models.length) errors.push("model-soal.json: id model duplikat");

  const semua = new Map<string, Q>();
  for (const { file, items } of input.soal) {
    for (const q of items) {
      if (semua.has(q.id)) errors.push(`${file} ${q.id}: id duplikat di bank soal`);
      semua.set(q.id, q);
      for (const msg of validasiSoal(q, models)) errors.push(`${file} ${q.id}: ${msg}`);
    }
  }

  const diLatihan = new Set<string>();
  for (const p of input.paket) if (p.jenis === "latihan") p.soal_ids.forEach((id) => diLatihan.add(id));

  for (const p of input.paket) {
    for (const id of p.soal_ids) if (!semua.has(id)) errors.push(`paket ${p.id}: soal ${id} tidak ada`);
    if (new Set(p.soal_ids).size !== p.soal_ids.length) errors.push(`paket ${p.id}: soal duplikat dalam paket`);

    if (p.jenis === "tryout") {
      for (const id of p.soal_ids) if (diLatihan.has(id)) errors.push(`tryout ${p.id}: soal ${id} juga ada di paket latihan`);
      const bp = input.blueprint.versi.find((v) => v.versi === p.blueprint_versi);
      if (!bp) {
        errors.push(`tryout ${p.id}: blueprint_versi tidak ditemukan`);
      } else {
        // Hitung komposisi aktual: TWK/TKP per topik (aspek), TIU per subtopik (sub-materi).
        const aktual: Record<string, Record<string, number>> = {};
        for (const id of p.soal_ids) {
          const q = semua.get(id);
          if (!q) continue;
          const k = kunciBlueprint(q);
          aktual[q.subtes] ??= {};
          aktual[q.subtes][k] = (aktual[q.subtes][k] ?? 0) + 1;
        }
        for (const [subtes, komp] of Object.entries(bp.komposisi)) {
          const kunci = new Set([...Object.keys(komp), ...Object.keys(aktual[subtes] ?? {})]);
          for (const k of kunci) {
            const harus = komp[k] ?? 0;
            const ada = aktual[subtes]?.[k] ?? 0;
            if (harus !== ada) errors.push(`tryout ${p.id}: ${subtes}/${k} harus ${harus}, ada ${ada}`);
          }
        }
      }
    }

    // Peringatan distribusi kesulitan 30/50/20.
    const qs = p.soal_ids.map((id) => semua.get(id)).filter((q): q is Q => !!q);
    if (qs.length >= 10) {
      const pct = (t: string) => (100 * qs.filter((q) => q.tingkat === t).length) / qs.length;
      const target = { mudah: 30, sedang: 50, sulit: 20 } as const;
      for (const [t, v] of Object.entries(target)) {
        const aktual = pct(t);
        if (Math.abs(aktual - v) > 10) warnings.push(`paket ${p.id}: ${t} ${aktual.toFixed(0)}% (target ${v}%)`);
      }
    }
  }
  return { errors, warnings };
}
