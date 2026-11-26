import { describe, expect, it } from "vitest";
import { validasiSemua } from "@/lib/validasi";
import { QuestionZ } from "@/lib/schema";
import models from "@content/model-soal.json";
import paket from "@content/paket.json";
import blueprint from "@content/blueprint.json";
import twk from "@content/soal/paket-1-twk.json";
import tiu from "@content/soal/paket-4-tiu-numerik.json";
import type { z } from "zod";

type Q = z.infer<typeof QuestionZ>;
const base = twk[0] as Q;
const cek = (q: Q, extra: { paket?: typeof paket } = {}) =>
  validasiSemua({
    models: models as never,
    soal: [{ file: "t.json", items: [q] }],
    paket: (extra.paket ?? []) as never,
    blueprint: blueprint as never,
  }).errors;

describe("konten nyata", () => {
  it("semua file konten lolos", () => {
    const r = validasiSemua({
      models: models as never,
      soal: [
        { file: "twk", items: twk as Q[] },
        { file: "tiu", items: tiu as Q[] },
      ],
      paket: paket as never,
      blueprint: blueprint as never,
    });
    expect(r.errors).toEqual([]);
  });
});

describe("validator menolak", () => {
  it("bukan 5 opsi", () => {
    expect(QuestionZ.safeParse({ ...base, opsi: base.opsi.slice(0, 4) }).success).toBe(false);
  });
  it("TWK/TIU tanpa tepat satu kunci", () => {
    const opsi = base.opsi.map((o, i) => ({ ...o, skor: i < 2 ? 5 : 0 }));
    expect(cek({ ...base, opsi }).join()).toMatch(/tepat satu opsi skor 5/);
  });
  it("TKP tanpa skor 1–5 unik", () => {
    const opsi = base.opsi.map((o) => ({ ...o, skor: 3 }));
    expect(cek({ ...base, subtes: "TKP", opsi }).join()).toMatch(/TKP/);
  });
  it("TWK tanpa rujukan", () => {
    expect(cek({ ...base, rujukan: undefined }).join()).toMatch(/rujukan/);
  });
  it("figural tanpa SVG", () => {
    expect(cek({ ...base, subtes: "TIU", topik: "Figural", model_id: "NUM-HIT-01" }).join()).toMatch(/gambar_svg/);
  });
  it("tanpa cara cepat / waktu target", () => {
    expect(QuestionZ.safeParse({ ...base, cara_cepat: "" }).success).toBe(false);
    expect(QuestionZ.safeParse({ ...base, waktu_target_detik: 0 }).success).toBe(false);
  });
  it("model_id tidak ada di katalog atau beda subtes", () => {
    expect(cek({ ...base, model_id: "TWK-XXX-99" }).join()).toMatch(/tidak ada di katalog/);
    expect(cek({ ...base, model_id: "NUM-HIT-01" }).join()).toMatch(/milik TIU/);
  });
  it("soal tryout yang juga ada di paket latihan", () => {
    const p = [
      { id: "l", nomor: 1, nama: "l", jenis: "latihan", durasi_menit: 1, soal_ids: [base.id] },
      { id: "t", nomor: 9, nama: "t", jenis: "tryout", durasi_menit: 100, soal_ids: [base.id], blueprint_versi: "A" },
    ];
    const e = cek(base, { paket: p as never }).join("\n");
    expect(e).toMatch(/juga ada di paket latihan/);
    expect(e).toMatch(/harus 8, ada 1/); // komposisi blueprint selisih → ditolak
  });
});
