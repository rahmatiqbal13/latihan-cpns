// Skema Zod konten (PRD §6.2, §6.4)
import { z } from "zod";

export const SubtesZ = z.enum(["TWK", "TIU", "TKP"]);

export const ModelSoalZ = z.object({
  id: z.string().regex(/^[A-Z]{3}-[A-Z]{2,4}(-\d{2})?$/, "format id model, mis. NUM-DER-03 / TKP-NET"),
  subtes: SubtesZ,
  aspek: z.string().min(1),
  nama: z.string().min(1),
  sumber: z.enum(["R", "FR", "A"]),
  cara_cepat_inti: z.string().min(1),
  jebakan_umum: z.array(z.string()).min(1),
  punya_generator: z.boolean(),
});

export const OpsiZ = z
  .object({
    id: z.string().min(1),
    teks: z.string().min(1).optional(),
    svg: z.string().startsWith("<svg").optional(),
    skor: z.number().int().min(0).max(5),
    pengecoh_id: z.string().optional(),
  })
  .refine((o) => o.teks || o.svg, "opsi butuh teks atau svg");

export const QuestionZ = z.object({
  id: z.string().regex(/^[A-Z]{3}-[A-Z]{2,4}-\d{4}$/, "format id soal, mis. TIU-DER-0007"),
  versi: z.number().int().min(1),
  subtes: SubtesZ,
  topik: z.string().min(1),
  subtopik: z.string().min(1),
  model_id: z.string().min(1),
  kerangka_id: z.string().optional(),
  tingkat: z.enum(["mudah", "sedang", "sulit"]),
  teks: z.string().min(1),
  gambar_svg: z.string().startsWith("<svg").optional(),
  opsi: z.array(OpsiZ).length(5, "harus tepat 5 opsi"),
  pembahasan: z.string().min(1),
  cara_cepat: z.string().min(1, "cara cepat wajib"),
  jebakan: z.string().min(1),
  kata_kunci: z.array(z.string()).optional(),
  rujukan: z.string().optional(),
  waktu_target_detik: z.number().int().positive("waktu target wajib"),
});

export const PackageZ = z.object({
  id: z.string().min(1),
  nomor: z.number().int(),
  nama: z.string().min(1),
  jenis: z.enum(["latihan", "tryout"]),
  durasi_menit: z.number().positive(),
  soal_ids: z.array(z.string()),
  blueprint_versi: z.enum(["A", "B"]).optional(),
});

/** komposisi: subtes → { kunci sub-materi (topik/subtopik) → jumlah } */
export const BlueprintZ = z.object({
  alokasi_waktu_ideal: z.record(SubtesZ, z.number()),
  versi: z.array(
    z.object({
      versi: z.enum(["A", "B"]),
      komposisi: z.record(SubtesZ, z.record(z.string(), z.number().int().nonnegative())),
    }),
  ),
});

export const SoalFileZ = z.array(QuestionZ);
