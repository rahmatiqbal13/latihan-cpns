// NUM-DER-01 — Deret aritmetika bertingkat (selisih tingkat 1–3)
import { int, pick } from "@/lib/rng";
import { base, cobaSampai, fmt, polaSelisih, prediksiSemuaPola, susunOpsi, teksDeret, tidakAmbigu, type Template } from "./_shared";

const ID = "NUM-DER-01";
const VERSI = 1;

function selisih(xs: number[]) {
  return xs.slice(1).map((v, i) => v - xs[i]);
}

export const template: Template = {
  id: ID,
  versi: VERSI,
  nama: "Deret aritmetika bertingkat",
  generate(seed) {
    return cobaSampai(seed, (rng) => {
      const tingkat = pick(rng, [1, 2, 2, 3] as const);
      const n = 6;
      // Bangun dari tingkat terdalam ke atas.
      let level: number[] = Array(n - tingkat + 1).fill(tingkat === 1 ? int(rng, 3, 12) : int(rng, 1, 4) * pick(rng, [1, -1, 1]));
      for (let t = tingkat; t >= 1; t--) {
        const awal = t === 1 ? int(rng, 2, 30) : int(rng, 1, 8);
        const atas = [awal];
        for (const d of level) atas.push(atas[atas.length - 1] + d);
        level = atas;
      }
      const semua = level; // n + 1 suku
      const deret = semua.slice(0, n);
      const kunci = semua[n];
      if (deret.some((x) => x < 0) || kunci < 0 || kunci > 999) return null;
      if (new Set(deret).size < n) return null;

      const d1 = selisih(deret);
      const pengecoh = [
        { teks: fmt(deret[n - 1] + d1[d1.length - 1]), pengecoh_id: "selisihTerakhirDiulang" },
        { teks: fmt(kunci + (tingkat >= 2 ? selisih(d1)[0] : 1)), pengecoh_id: "salahHitungTingkat" },
      ];
      const pengisi = [kunci + 1, kunci - 1, kunci + 2, kunci - 2, kunci + 3].map(fmt);
      const opsi = susunOpsi(rng, fmt(kunci), pengecoh, pengisi);
      if (!opsi) return null;
      const nilaiOpsi = opsi.map((o) => Number(o.teks!.replace(/\./g, "")));
      if (nilaiOpsi.some((v) => v < 0)) return null;
      if (!tidakAmbigu(deret, kunci, nilaiOpsi)) return null;

      const baris: string[] = [];
      let lv = deret;
      for (let t = 1; t <= tingkat; t++) {
        lv = selisih(lv);
        baris.push(`Selisih tingkat ${t}: ${lv.join(", ")}`);
      }
      return base({ id: ID, versi: VERSI }, seed, {
        topik: "Numerik",
        subtopik: "Deret",
        tingkat: tingkat === 1 ? "mudah" : tingkat === 2 ? "sedang" : "sulit",
        teks: `Suku berikutnya dari deret ${teksDeret(deret)} adalah …`,
        opsi,
        pembahasan:
          `Jawaban: ${fmt(kunci)}.\n` +
          baris.join("\n") +
          `\nSelisih tingkat ${tingkat} tetap, jadi lanjutkan pola dari bawah ke atas sampai suku ke-${n + 1} = ${fmt(kunci)}.`,
        cara_cepat:
          "1) Tulis selisih antarsuku. 2) Jika belum tetap, hitung selisih dari selisih. 3) Tambahkan dari bawah ke atas (±20 detik).",
        jebakan:
          "Pengecoh utama mengulang selisih terakhir apa adanya, padahal selisihnya sendiri ikut bertambah.",
        waktu_target_detik: tingkat === 3 ? 60 : 45,
        data: { deret },
      });
    });
  },
  solve(q) {
    const xs = q.data.deret as number[];
    return fmt(polaSelisih(xs)!);
  },
  alternatifPola(q) {
    return prediksiSemuaPola(q.data.deret as number[]).map(fmt);
  },
};
