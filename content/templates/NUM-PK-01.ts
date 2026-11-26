// NUM-PK-01 — Perbandingan kuantitatif aljabar (P vs Q dengan batasan variabel)
import { int, pick } from "@/lib/rng";
import { base, cobaSampai, susunOpsi, type Kandidat, type Template } from "./_shared";

const ID = "NUM-PK-01";
const VERSI = 1;

export const REL = {
  gt: "P > Q",
  lt: "P < Q",
  eq: "P = Q",
  tt: "Hubungan P dan Q tidak dapat ditentukan",
  dbl: "2P = Q",
} as const;
type Rel = keyof typeof REL;

type Data =
  | { jenis: "kuadrat"; N: number; n: number; batas: "tanpa" | "positif" | "negatif" }
  | { jenis: "linear"; c: number; e: number }
  | { jenis: "jumlahKuadrat"; batas: "keduanyaPositif" | "bedaTanda" | "tanpa" };

function relasiKe(sign: number): Rel {
  return sign > 0 ? "gt" : sign < 0 ? "lt" : "eq";
}

export const template: Template = {
  id: ID,
  versi: VERSI,
  nama: "Perbandingan kuantitatif aljabar",
  generate(seed) {
    return cobaSampai(seed, (rng) => {
      const jenis = pick(rng, ["kuadrat", "kuadrat", "linear", "jumlahKuadrat"] as const);
      let data: Data, teks: string, kunci: Rel, pembahasan: string, pengecoh: Kandidat[];
      let cara: string, jebakan: string, kataKunci: string[] | undefined;

      if (jenis === "kuadrat") {
        const n = int(rng, 2, 15);
        const batas = pick(rng, ["tanpa", "tanpa", "positif", "negatif"] as const);
        data = { jenis, N: n * n, n, batas };
        const ket = batas === "positif" ? " dan x > 0" : batas === "negatif" ? " dan x < 0" : "";
        teks = `Jika x² = ${n * n}${ket}, maka:\nP = x\nQ = ${n}\nHubungan yang benar antara P dan Q adalah …`;
        kunci = batas === "tanpa" ? "tt" : batas === "positif" ? "eq" : "lt";
        pengecoh = [{ teks: batas === "positif" ? REL.tt : REL.eq, pengecoh_id: "akarNegatifDiabaikan" }];
        pembahasan =
          `Jawaban: ${REL[kunci]}.\nx² = ${n * n} berarti x = ${n} atau x = −${n}. ` +
          (batas === "tanpa"
            ? `Tanpa batasan tanda, P bisa ${n} (P = Q) atau −${n} (P < Q), jadi hubungan tidak dapat ditentukan.`
            : batas === "positif"
              ? `Karena x > 0, x = ${n}, jadi P = Q.`
              : `Karena x < 0, x = −${n}, jadi P < Q.`);
        cara = "1) Akar dari kuadrat selalu punya dua kemungkinan: + dan −. 2) Cek apakah soal membatasi tanda. 3) Jika tidak, bandingkan kedua kemungkinan (±15 detik).";
        jebakan = "Langsung mengambil akar positif saja sehingga memilih P = Q.";
        kataKunci = batas === "tanpa" ? ["x²"] : [batas === "positif" ? "x > 0" : "x < 0"];
      } else if (jenis === "linear") {
        const x = int(rng, -6, 12);
        const y = int(rng, -6, 12);
        if (x === y || 2 * x === y) return null;
        const c = 2 * x + y;
        const e = x + 2 * y;
        data = { jenis, c, e };
        teks = `Diketahui 2x + y = ${c} dan x + 2y = ${e}.\nP = x\nQ = y\nHubungan yang benar antara P dan Q adalah …`;
        kunci = relasiKe(x - y);
        pengecoh = [{ teks: REL[kunci === "gt" ? "lt" : "gt"], pengecoh_id: "salahEliminasi" }];
        pembahasan =
          `Jawaban: ${REL[kunci]}.\nKurangkan kedua persamaan: (2x + y) − (x + 2y) = ${c} − ${e} → x − y = ${String(c - e).replace("-", "−")}.\n` +
          `Karena x − y ${c - e > 0 ? "> 0" : "< 0"}, maka ${REL[kunci]}. (x = ${x}, y = ${y})`;
        cara = "1) Yang ditanya hanya selisih x − y. 2) Kurangkan kedua persamaan langsung. 3) Lihat tanda hasilnya, tidak perlu mencari x dan y (±20 detik).";
        jebakan = "Menghitung x dan y satu per satu lalu salah tanda saat eliminasi.";
      } else {
        const batas = pick(rng, ["keduanyaPositif", "bedaTanda", "tanpa"] as const);
        data = { jenis, batas };
        const ket =
          batas === "keduanyaPositif"
            ? "x > 0 dan y > 0"
            : batas === "bedaTanda"
              ? "x > 0 dan y < 0"
              : "x dan y bilangan bulat tidak nol";
        teks = `Jika ${ket}, maka:\nP = (x + y)²\nQ = x² + y²\nHubungan yang benar antara P dan Q adalah …`;
        kunci = batas === "keduanyaPositif" ? "gt" : batas === "bedaTanda" ? "lt" : "tt";
        pengecoh = [{ teks: REL.eq, pengecoh_id: "kuadratDisebar" }];
        pembahasan =
          `Jawaban: ${REL[kunci]}.\nP = (x + y)² = x² + 2xy + y², jadi P − Q = 2xy.\n` +
          (batas === "keduanyaPositif"
            ? "x dan y positif → 2xy > 0 → P > Q."
            : batas === "bedaTanda"
              ? "x dan y berbeda tanda → 2xy < 0 → P < Q."
              : "Tanda xy tidak diketahui (bisa positif atau negatif) → tidak dapat ditentukan.");
        cara = "1) Jabarkan (x + y)² = x² + 2xy + y². 2) Selisih P − Q = 2xy. 3) Tentukan tanda xy dari batasan (±15 detik).";
        jebakan = "Menganggap (x + y)² = x² + y² sehingga memilih P = Q.";
        kataKunci = [ket];
      }

      const pengisi = (Object.keys(REL) as Rel[]).map((k) => REL[k]);
      const opsi = susunOpsi(rng, REL[kunci], pengecoh, pengisi);
      if (!opsi) return null;
      return base({ id: ID, versi: VERSI }, seed, {
        topik: "Numerik",
        subtopik: "Perbandingan kuantitatif",
        tingkat: jenis === "linear" ? "sedang" : "mudah",
        teks,
        opsi,
        pembahasan,
        cara_cepat: cara,
        jebakan,
        kata_kunci: kataKunci,
        waktu_target_detik: 40,
        data,
      });
    });
  },
  /** Solver brute-force: cari semua (x, y) bulat yang memenuhi syarat, lalu lihat tanda P − Q. */
  solve(q) {
    const d = q.data as Data;
    const tanda = new Set<number>();
    for (let x = -60; x <= 60; x++) {
      for (let y = -60; y <= 60; y++) {
        let ok: boolean, selisih: number;
        if (d.jenis === "kuadrat") {
          if (y !== 0) continue; // y tidak dipakai
          ok = x * x === d.N && (d.batas === "tanpa" || (d.batas === "positif" ? x > 0 : x < 0));
          selisih = x - d.n;
        } else if (d.jenis === "linear") {
          ok = 2 * x + y === d.c && x + 2 * y === d.e;
          selisih = x - y;
        } else {
          ok =
            x !== 0 &&
            y !== 0 &&
            (d.batas === "tanpa" || (d.batas === "keduanyaPositif" ? x > 0 && y > 0 : x > 0 && y < 0));
          selisih = (x + y) ** 2 - (x * x + y * y);
        }
        if (ok) tanda.add(Math.sign(selisih));
      }
    }
    if (tanda.size !== 1) return REL.tt;
    return REL[relasiKe([...tanda][0])];
  },
};
