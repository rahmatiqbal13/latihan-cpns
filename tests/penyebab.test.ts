import { describe, expect, it } from "vitest";
import { MODELS } from "@/lib/content";
import { jenisSoal, labelPenyebab, pilihanPenyebab, SEMUA_PENYEBAB, TINDAKAN } from "@/lib/penyebab";

const ids = (xs: { id: string }[]) => xs.map((x) => x.id);

describe("penyebab salah mengikuti jenis soal", () => {
  it("TWK = pengetahuan: tidak ada 'Salah hitung'", () => {
    const twk = MODELS.find((m) => m.subtes === "TWK")!;
    expect(jenisSoal("TWK", twk.id)).toBe("pengetahuan");
    const p = ids(pilihanPenyebab("TWK", twk.id));
    expect(p).not.toContain("hitung");
    expect(p).toEqual(expect.arrayContaining(["lupa", "tertukar", "baca", "pengecoh", "waktu"]));
  });

  it("TIU numerik = hitungan (aspek model atau topik rinci)", () => {
    const num = MODELS.find((m) => m.subtes === "TIU" && m.aspek === "Numerik")!;
    expect(jenisSoal("TIU", num.id)).toBe("hitungan");
    expect(jenisSoal("TIU", undefined, "Deret")).toBe("hitungan");
    expect(ids(pilihanPenyebab("TIU", num.id))).toContain("hitung");
  });

  it("TIU verbal/figural = penalaran", () => {
    expect(jenisSoal("TIU", undefined, "Silogisme")).toBe("penalaran");
    expect(jenisSoal("TIU", undefined, "Serial figural")).toBe("penalaran");
    expect(ids(pilihanPenyebab("TIU", undefined, "Silogisme"))).toEqual(
      expect.arrayContaining(["aturan", "pola", "simpul"]),
    );
  });

  it("TKP tetap memakai daftar TKP", () => {
    expect(ids(pilihanPenyebab("TKP")).every((id) => id.startsWith("tkp_"))).toBe(true);
  });

  it("setiap penyebab punya label unik; setiap penyebab non-TKP punya tindakan", () => {
    const all = ids(SEMUA_PENYEBAB);
    expect(new Set(all).size).toBe(all.length);
    expect(new Set(SEMUA_PENYEBAB.map((p) => p.label)).size).toBe(all.length);
    for (const id of all) if (!id.startsWith("tkp_")) expect(TINDAKAN[id as keyof typeof TINDAKAN]).toBeTruthy();
    expect(labelPenyebab("hitung")).toBe("Salah hitung"); // data lama tetap berlabel
  });
});
