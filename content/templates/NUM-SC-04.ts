// NUM-SC-04 — Diskon bertingkat & untung-rugi (persen berantai)
import { int, pick } from "@/lib/rng";
import { base, cobaSampai, fmt, rupiah, susunOpsi, type Template } from "./_shared";

const ID = "NUM-SC-04";
const VERSI = 1;

type Data =
  | { jenis: "diskon"; harga: number; a: number; b: number }
  | { jenis: "naikTurun"; x: number; y: number };

function teksUntung(p: number): string {
  if (p === 0) return "Tidak untung dan tidak rugi";
  return `${p > 0 ? "Untung" : "Rugi"} ${fmt(Math.abs(p))}%`;
}

export const template: Template = {
  id: ID,
  versi: VERSI,
  nama: "Diskon bertingkat & untung-rugi",
  generate(seed) {
    return cobaSampai(seed, (rng) => {
      const jenis = pick(rng, ["diskon", "diskon", "naikTurun"] as const);
      if (jenis === "diskon") {
        const harga = int(rng, 8, 60) * 25_000;
        const a = pick(rng, [10, 20, 25, 30, 40, 50]);
        const b = pick(rng, [10, 20, 25, 30]);
        const akhir = (harga * (100 - a) * (100 - b)) / 10_000;
        if (!Number.isInteger(akhir) || akhir % 100 !== 0) return null;
        const dijumlah = (harga * (100 - a - b)) / 100;
        const kunci = rupiah(akhir);
        const opsi = susunOpsi(
          rng,
          kunci,
          [
            { teks: rupiah(dijumlah), pengecoh_id: "diskonDijumlahkan" },
            { teks: rupiah(harga - akhir), pengecoh_id: "yangDitanyaPotongan" },
            { teks: rupiah((harga * (100 - a)) / 100), pengecoh_id: "diskonKeduaTerlewat" },
          ],
          [akhir + 5_000, akhir - 5_000, akhir + 10_000].map(rupiah),
        );
        if (!opsi) return null;
        const setelahA = (harga * (100 - a)) / 100;
        const data: Data = { jenis, harga, a, b };
        return base({ id: ID, versi: VERSI }, seed, {
          topik: "Numerik",
          subtopik: "Soal cerita",
          tingkat: "sedang",
          teks: `Sebuah tas berharga ${rupiah(harga)} mendapat diskon ${a}% + ${b}%. Harga yang harus dibayar adalah …`,
          opsi,
          pembahasan:
            `Jawaban: ${kunci}.\nDiskon bertingkat dihitung berurutan, bukan dijumlahkan.\n` +
            `Setelah diskon ${a}%: ${rupiah(harga)} × ${100 - a}% = ${rupiah(setelahA)}.\n` +
            `Setelah diskon ${b}%: ${rupiah(setelahA)} × ${100 - b}% = ${kunci}.`,
          cara_cepat: `1) Ubah diskon jadi pengali sisa: ${(100 - a) / 100} × ${(100 - b) / 100}. 2) Kalikan dengan harga. 3) Cek: hasil harus lebih mahal dari diskon ${a + b}% (±30 detik).`,
          jebakan: `Diskon ${a}% + ${b}% tidak sama dengan diskon ${a + b}%. Pengecoh lain: menjawab besar potongan, bukan harga bayar.`,
          kata_kunci: ["harga yang harus dibayar", `${a}% + ${b}%`],
          waktu_target_detik: 50,
          data,
        });
      }
      const x = pick(rng, [10, 20, 25, 30, 40, 50]);
      const y = pick(rng, [10, 20, 25, 30, 40]);
      const p = ((100 + x) * (100 - y)) / 100 - 100; // persen untung (+) / rugi (−)
      if (!Number.isInteger(p * 10) || x - y === p) return null;
      const kunci = teksUntung(p);
      const opsi = susunOpsi(
        rng,
        kunci,
        [{ teks: teksUntung(x - y), pengecoh_id: "persenDijumlahkan" }],
        [teksUntung(0), teksUntung(p + 2), teksUntung(-p), teksUntung(p - 2), teksUntung(Math.abs(p) + 5)],
      );
      if (!opsi) return null;
      const data: Data = { jenis, x, y };
      return base({ id: ID, versi: VERSI }, seed, {
        topik: "Numerik",
        subtopik: "Soal cerita",
        tingkat: "sulit",
        teks: `Seorang pedagang menaikkan harga barang ${x}% dari harga beli, lalu memberi diskon ${y}% dari harga yang sudah dinaikkan. Dibanding harga beli, pedagang tersebut …`,
        opsi,
        pembahasan:
          `Jawaban: ${kunci}.\nMisalkan harga beli 100. Setelah naik ${x}%: ${100 + x}. ` +
          `Setelah diskon ${y}%: ${100 + x} × ${100 - y}% = ${fmt(((100 + x) * (100 - y)) / 100)}.\n` +
          `Dibanding 100: ${p === 0 ? "sama" : `${p > 0 ? "lebih" : "kurang"} ${fmt(Math.abs(p))}`} → ${kunci.toLowerCase()}.`,
        cara_cepat: "1) Misalkan harga beli 100. 2) Kalikan pengali berurutan. 3) Bandingkan dengan 100 (±25 detik).",
        jebakan: `Menghitung ${x}% − ${y}% = ${x - y}% (persen dijumlahkan), padahal diskon dihitung dari harga yang sudah naik.`,
        waktu_target_detik: 45,
        data,
      });
    });
  },
  solve(q) {
    const d = q.data as Data;
    if (d.jenis === "diskon") {
      let h = d.harga;
      h -= (h * d.a) / 100;
      h -= (h * d.b) / 100;
      return rupiah(Math.round(h));
    }
    const beli = 1000;
    const jual = beli * (1 + d.x / 100) * (1 - d.y / 100);
    return teksUntung(Math.round(((jual - beli) / beli) * 1000) / 10);
  },
};
