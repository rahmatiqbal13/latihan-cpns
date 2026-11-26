// Uji 1.000 seed per template (PRD §4.6 Generator)
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@content/templates";
import { seedsDrill } from "@/lib/drill";

const SEEDS = Array.from({ length: 1000 }, (_, i) => i * 7919 + 1);
const angka = (t: string) => {
  const m = t.replace(/^Rp/, "").replace(/\./g, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(m) ? Number(m) : null;
};

for (const t of Object.values(TEMPLATES)) {
  describe(t.id, () => {
    it("1.000 seed: 5 opsi unik, tepat satu kunci, kunci = solve()", () => {
      for (const seed of SEEDS) {
        const q = t.generate(seed);
        expect(q.opsi).toHaveLength(5);
        const teks = q.opsi.map((o) => o.teks);
        expect(new Set(teks).size, `seed ${seed}: ${teks}`).toBe(5);
        const kunci = q.opsi.filter((o) => o.skor === 5);
        expect(kunci).toHaveLength(1);
        expect(q.opsi.filter((o) => o.skor === 0)).toHaveLength(4);
        expect(t.solve(q), `seed ${seed}`).toBe(kunci[0].teks);
        // Tidak ada opsi angka negatif.
        for (const x of teks) {
          const n = angka(x!);
          if (n != null) expect(n, `seed ${seed}: ${x}`).toBeGreaterThanOrEqual(0);
        }
        expect(q.waktu_target_detik).toBeGreaterThan(0);
        expect(q.cara_cepat.length).toBeGreaterThan(0);
      }
    });

    it("seed sama → soal identik", () => {
      for (const seed of SEEDS.slice(0, 50)) {
        expect(JSON.stringify(t.generate(seed))).toBe(JSON.stringify(t.generate(seed)));
      }
    });

    it("drill 10 soal tidak memiliki dua soal identik", () => {
      for (let sesi = 1; sesi <= 50; sesi++) {
        const teks = seedsDrill(t.id, 10, sesi).map((s) => t.generate(s).teks);
        expect(teks).toHaveLength(10);
        expect(new Set(teks).size).toBe(10);
      }
    });

    if (t.alternatifPola) {
      it("deret: pola alternatif tidak menunjuk ke opsi lain", () => {
        for (const seed of SEEDS) {
          const q = t.generate(seed);
          const kunci = q.opsi.find((o) => o.skor === 5)!.teks;
          const lain = q.opsi.filter((o) => o.skor === 0).map((o) => o.teks);
          for (const p of t.alternatifPola!(q)) {
            expect(lain.includes(p) && p !== kunci, `seed ${seed}: pola alternatif → ${p}`).toBe(false);
          }
        }
      });
    }
  });
}
