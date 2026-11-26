// NUM-DER-04 — Deret campuran: pola ×a+b dan n² ± k
import { int, pick } from "@/lib/rng";
import { base, cobaSampai, fmt, polaLinear, polaSelisih, prediksiSemuaPola, susunOpsi, teksDeret, tidakAmbigu, type Template } from "./_shared";

const ID = "NUM-DER-04";
const VERSI = 1;
const tanda = (x: number) => (x >= 0 ? `+ ${x}` : `− ${-x}`);

export const template: Template = {
  id: ID,
  versi: VERSI,
  nama: "Deret campuran (×a+b, n²±k)",
  generate(seed) {
    return cobaSampai(seed, (rng) => {
      const jenis = pick(rng, ["linear", "kuadrat"] as const);
      let deret: number[];
      let kunci: number;
      let pembahasan: string;
      let pengecoh: { teks: string; pengecoh_id: string }[];

      if (jenis === "linear") {
        const a = pick(rng, [2, 3] as const);
        const b = int(rng, -3, 4);
        if (b === 0) return null;
        const n = a === 2 ? 6 : 5;
        const semua = [int(rng, 1, 9)];
        while (semua.length < n + 1) semua.push(semua[semua.length - 1] * a + b);
        deret = semua.slice(0, n);
        kunci = semua[n];
        const akhir = deret[n - 1];
        pengecoh = [
          { teks: fmt(akhir * a), pengecoh_id: "hanyaDikali" },
          { teks: fmt(akhir + (akhir - deret[n - 2])), pengecoh_id: "selisihTerakhirDiulang" },
        ];
        pembahasan =
          `Jawaban: ${fmt(kunci)}.\nSetiap suku = suku sebelumnya × ${a} ${tanda(b)}.\n` +
          deret.slice(1).map((x, i) => `${deret[i]} × ${a} ${tanda(b)} = ${x}`).join("\n") +
          `\n${fmt(akhir)} × ${a} ${tanda(b)} = ${fmt(kunci)}.`;
      } else {
        const s = int(rng, 1, 6);
        const k = int(rng, -5, 5);
        if (k === 0) return null;
        const n = 6;
        const semua = Array.from({ length: n + 1 }, (_, i) => (i + s) ** 2 + k);
        deret = semua.slice(0, n);
        kunci = semua[n];
        const akhir = deret[n - 1];
        pengecoh = [
          { teks: fmt((n + s) ** 2), pengecoh_id: "kuadratTanpaK" },
          { teks: fmt(akhir + (akhir - deret[n - 2])), pengecoh_id: "selisihTerakhirDiulang" },
        ];
        pembahasan =
          `Jawaban: ${fmt(kunci)}.\nSetiap suku = bilangan kuadrat ${tanda(k)}:\n` +
          deret.map((x, i) => `${i + s}² ${tanda(k)} = ${x}`).join(", ") +
          `.\nSuku berikutnya: ${n + s}² ${tanda(k)} = ${fmt(kunci)}.`;
      }
      if (deret.some((x) => x < 0) || kunci > 3000) return null;
      if (deret.some((x, i) => i > 0 && x <= deret[i - 1])) return null; // harus naik tegas

      const pengisi = [kunci + 1, kunci - 1, kunci + 2, kunci + 4, kunci - 3].map(fmt);
      const opsi = susunOpsi(rng, fmt(kunci), pengecoh, pengisi);
      if (!opsi) return null;
      const nilai = opsi.map((o) => Number(o.teks!.replace(/\./g, "")));
      if (nilai.some((v) => v < 0)) return null;
      if (!tidakAmbigu(deret, kunci, nilai)) return null;

      return base({ id: ID, versi: VERSI }, seed, {
        topik: "Numerik",
        subtopik: "Deret",
        tingkat: jenis === "linear" ? "sulit" : "sedang",
        teks: `Suku berikutnya dari deret ${teksDeret(deret)} adalah …`,
        opsi,
        pembahasan,
        cara_cepat:
          jenis === "linear"
            ? "1) Jika suku naik hampir 2× atau 3×, coba ×a lalu cari sisa (+b). 2) Cek pada 2 pasang suku. 3) Terapkan ke suku terakhir (±30 detik)."
            : "1) Cocokkan suku dengan bilangan kuadrat terdekat (1, 4, 9, 16, 25, …). 2) Cari selisih tetap k. 3) Kuadrat berikutnya ± k (±25 detik).",
        jebakan:
          jenis === "linear"
            ? "Pengecoh lupa menambahkan b (hanya dikali) atau memakai selisih dua suku terakhir."
            : "Pengecoh lupa ± k (hanya kuadrat) atau mengulang selisih terakhir.",
        waktu_target_detik: 50,
        data: { deret, jenis },
      });
    });
  },
  solve(q) {
    const xs = q.data.deret as number[];
    return fmt((q.data.jenis === "linear" ? polaLinear(xs) : polaSelisih(xs))!);
  },
  alternatifPola(q) {
    return prediksiSemuaPola(q.data.deret as number[]).map(fmt);
  },
};
