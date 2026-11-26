// NUM-SC-01 — Jarak–kecepatan–waktu: berpapasan / menyusul, berangkat beda waktu
import { int, pick } from "@/lib/rng";
import { base, cobaSampai, susunOpsi, type Template } from "./_shared";

const ID = "NUM-SC-01";
const VERSI = 1;
const KEC = [40, 44, 48, 52, 56, 60, 64, 72, 80]; // kelipatan 4 → jarak per 15 menit bulat

/** Menit sejak 00.00 → "08.45" */
export function jam(m: number): string {
  const h = Math.floor(m / 60) % 24;
  const mm = ((m % 60) + 60) % 60;
  return `${String(h).padStart(2, "0")}.${String(mm).padStart(2, "0")}`;
}

/** 225 → "3 jam 45 menit" */
export function durasi(m: number): string {
  const h = Math.floor(m / 60), mm = m % 60;
  return [h ? `${h} jam` : "", mm ? `${mm} menit` : ""].filter(Boolean).join(" ");
}
const bulat5 = (m: number) => Math.round(m / 5) * 5;

type Data = { jenis: "berpapasan" | "menyusul"; berangkatA: number; tunda: number; v1: number; v2: number; D?: number };

export const template: Template = {
  id: ID,
  versi: VERSI,
  nama: "Jarak–kecepatan–waktu",
  generate(seed) {
    return cobaSampai(seed, (rng) => {
      const jenis = pick(rng, ["berpapasan", "menyusul"] as const);
      const berangkatA = int(rng, 24, 40) * 15; // 06.00–10.00
      const tunda = pick(rng, [15, 30, 45, 60]);
      const v1 = pick(rng, KEC);
      let v2 = pick(rng, KEC);
      let t: number; // menit setelah B berangkat
      let data: Data, teks: string, pembahasan: string;
      const pengecoh: { teks: string; pengecoh_id: string }[] = [];

      if (jenis === "berpapasan") {
        t = pick(rng, [30, 45, 60, 75, 90, 105, 120]);
        const D = (v1 * (tunda + t)) / 60 + (v2 * t) / 60;
        if (!Number.isInteger(D)) return null;
        data = { jenis, berangkatA, tunda, v1, v2, D };
        const jA = (v1 * tunda) / 60;
        teks =
          `Jarak kota P dan Q adalah ${D} km. Andi berangkat dari P ke Q pukul ${jam(berangkatA)} dengan kecepatan ${v1} km/jam. ` +
          `Budi berangkat dari Q ke P pukul ${jam(berangkatA + tunda)} dengan kecepatan ${v2} km/jam. Pukul berapa mereka berpapasan?`;
        pembahasan =
          `Jawaban: pukul ${jam(berangkatA + tunda + t)}.\n` +
          `Saat Budi berangkat, Andi sudah menempuh ${v1} × ${tunda}/60 = ${jA} km. Sisa jarak ${D} − ${jA} = ${D - jA} km.\n` +
          `Waktu berpapasan = sisa jarak ÷ (v1 + v2) = ${D - jA} ÷ ${v1 + v2} = ${durasi(t)} setelah ${jam(berangkatA + tunda)}.`;
        // Pengecoh: lupa selisih keberangkatan (semua jarak dibagi jumlah kecepatan sejak Andi berangkat)
        const salah = bulat5((D / (v1 + v2)) * 60);
        pengecoh.push({ teks: `pukul ${jam(berangkatA + salah)}`, pengecoh_id: "selisihWaktuDiabaikan" });
        pengecoh.push({ teks: `pukul ${jam(berangkatA + t)}`, pengecoh_id: "salahTitikAwal" });
      } else {
        if (v2 <= v1) v2 = v1 + pick(rng, [8, 12, 16, 20, 24]);
        // B mengejar: t = v1·tunda / (v2 − v1)
        t = (v1 * tunda) / (v2 - v1);
        if (!Number.isInteger(t) || t % 5 !== 0 || t > 300) return null;
        data = { jenis, berangkatA, tunda, v1, v2 };
        teks =
          `Andi bersepeda motor dari kota P pukul ${jam(berangkatA)} dengan kecepatan ${v1} km/jam. ` +
          `Budi menyusul dari tempat yang sama pukul ${jam(berangkatA + tunda)} melalui jalan yang sama dengan kecepatan ${v2} km/jam. Pukul berapa Budi menyusul Andi?`;
        const jA = (v1 * tunda) / 60;
        pembahasan =
          `Jawaban: pukul ${jam(berangkatA + tunda + t)}.\n` +
          `Saat Budi berangkat, Andi sudah ${v1} × ${tunda}/60 = ${jA} km di depan.\n` +
          `Selisih kecepatan ${v2} − ${v1} = ${v2 - v1} km/jam. Waktu menyusul = ${jA} ÷ ${v2 - v1} jam = ${durasi(t)} setelah ${jam(berangkatA + tunda)}.`;
        const salah = bulat5((v1 * tunda) / (v1 + v2));
        pengecoh.push({ teks: `pukul ${jam(berangkatA + tunda + salah)}`, pengecoh_id: "kecepatanDijumlahkan" });
        pengecoh.push({ teks: `pukul ${jam(berangkatA + t)}`, pengecoh_id: "salahTitikAwal" });
      }

      const k = berangkatA + tunda + t;
      const kunci = `pukul ${jam(k)}`;
      const pengisi = [k + 15, k - 15, k + 30, k - 30, k + 10].map((m) => `pukul ${jam(m)}`);
      const opsi = susunOpsi(rng, kunci, pengecoh, pengisi);
      if (!opsi) return null;
      return base({ id: ID, versi: VERSI }, seed, {
        topik: "Numerik",
        subtopik: "Soal cerita",
        tingkat: jenis === "menyusul" ? "sedang" : "sulit",
        teks,
        opsi,
        pembahasan,
        cara_cepat:
          jenis === "berpapasan"
            ? "1) Hitung jarak yang sudah ditempuh yang berangkat duluan. 2) Sisa jarak ÷ (v1 + v2). 3) Tambahkan ke jam keberangkatan yang kedua (±45 detik)."
            : "1) Jarak tertinggal = v1 × selisih waktu. 2) Bagi dengan (v2 − v1). 3) Tambahkan ke jam keberangkatan penyusul (±40 detik).",
        jebakan:
          jenis === "berpapasan"
            ? "Mengabaikan selisih waktu berangkat, atau menambahkan hasil ke jam berangkat orang pertama."
            : "Menjumlahkan kecepatan (itu untuk berpapasan), padahal menyusul memakai selisih kecepatan.",
        kata_kunci: [jenis === "berpapasan" ? "berpapasan" : "menyusul", "pukul"],
        waktu_target_detik: 75,
        data,
      });
    });
  },
  solve(q) {
    // Simulasi menit demi menit (independen dari rumus).
    // Posisi dikali 60 agar tetap bilangan bulat (tanpa galat pecahan).
    const d = q.data as Data;
    for (let m = 1; m < 24 * 60; m++) {
      const a60 = d.v1 * m;
      const jalanB60 = d.v2 * Math.max(0, m - d.tunda);
      const temu =
        d.jenis === "berpapasan" ? a60 + jalanB60 >= d.D! * 60 : m > d.tunda && jalanB60 >= a60;
      if (temu) return `pukul ${jam(d.berangkatA + m)}`;
    }
    return "tidak bertemu";
  },
};
