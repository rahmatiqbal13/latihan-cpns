// NUM-DER-03 — Deret selang-seling (dua deret aritmetika diselang-seling)
import { int, pick } from "@/lib/rng";
import { base, cobaSampai, fmt, polaSelang, prediksiSemuaPola, susunOpsi, teksDeret, tidakAmbigu, type Template } from "./_shared";

const ID = "NUM-DER-03";
const VERSI = 1;

export const template: Template = {
  id: ID,
  versi: VERSI,
  nama: "Deret selang-seling",
  generate(seed) {
    return cobaSampai(seed, (rng) => {
      const n = pick(rng, [7, 8] as const);
      const a1 = int(rng, 1, 40);
      const d1 = int(rng, 2, 9) * pick(rng, [1, 1, -1]);
      const a2 = int(rng, 1, 40);
      const d2 = int(rng, 2, 9) * pick(rng, [1, 1, -1]);
      if (d1 === d2) return null;
      const semua = Array.from({ length: n + 1 }, (_, i) =>
        i % 2 === 0 ? a1 + (i / 2) * d1 : a2 + ((i - 1) / 2) * d2,
      );
      const deret = semua.slice(0, n);
      const kunci = semua[n];
      if (semua.some((x) => x < 1)) return null;

      const akhir = deret[n - 1];
      const lain = semua[n - 1] + (n % 2 === 0 ? d2 : d1); // suku berikut deret yang satunya
      const pengecoh = [
        { teks: fmt(akhir + (akhir - deret[n - 2])), pengecoh_id: "deretTidakDipisah" },
        { teks: fmt(lain), pengecoh_id: "salahSubDeret" },
      ];
      const dK = n % 2 === 0 ? d1 : d2;
      const pengisi = [kunci + dK, kunci - 1, kunci + 1, kunci + 2, kunci - 2].map(fmt);
      const opsi = susunOpsi(rng, fmt(kunci), pengecoh, pengisi);
      if (!opsi) return null;
      const nilai = opsi.map((o) => Number(o.teks!.replace(/\./g, "")));
      if (nilai.some((v) => v < 0)) return null;
      if (!tidakAmbigu(deret, kunci, nilai)) return null;

      const ganjil = deret.filter((_, i) => i % 2 === 0);
      const genap = deret.filter((_, i) => i % 2 === 1);
      const tanda = (d: number) => (d > 0 ? `+${d}` : `${d}`);
      const target = n % 2 === 0 ? "ganjil" : "genap";
      return base({ id: ID, versi: VERSI }, seed, {
        topik: "Numerik",
        subtopik: "Deret",
        tingkat: d1 < 0 || d2 < 0 ? "sulit" : "sedang",
        teks: `Suku berikutnya dari deret ${teksDeret(deret)} adalah …`,
        opsi,
        pembahasan:
          `Jawaban: ${fmt(kunci)}.\n` +
          `Pisahkan suku urutan ganjil dan genap.\n` +
          `Suku ganjil (ke-1, 3, 5, …): ${ganjil.join(", ")} → pola ${tanda(d1)}.\n` +
          `Suku genap (ke-2, 4, 6, …): ${genap.join(", ")} → pola ${tanda(d2)}.\n` +
          `Suku ke-${n + 1} adalah suku ${target}, jadi ${fmt(semua[n - 2])} ${tanda(dK)} = ${fmt(kunci)}.`,
        cara_cepat:
          "1) Jika selisih berurutan naik-turun tidak teratur, curigai selang-seling. 2) Lompati satu suku: cek suku ke-1, 3, 5 dan ke-2, 4, 6. 3) Tentukan suku berikut milik deret mana (±25 detik).",
        jebakan:
          "Opsi pengecoh berasal dari melanjutkan selisih dua suku terakhir (deret tidak dipisah) atau melanjutkan deret yang salah.",
        waktu_target_detik: 40,
        data: { deret },
      });
    });
  },
  solve(q) {
    return fmt(polaSelang(q.data.deret as number[])!);
  },
  alternatifPola(q) {
    return prediksiSemuaPola(q.data.deret as number[]).map(fmt);
  },
};
