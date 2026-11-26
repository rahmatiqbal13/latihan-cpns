// Analisis waktu tryout (PRD §4.3 O). Fungsi murni: jawaban + blueprint → angka + kalimat.
import type { AttemptAnswer, Subtes } from "./types";

export interface InputAnalisis {
  answers: AttemptAnswer[];
  mulaiAt: string;
  durasiMenit: number;
  /** Alokasi ideal per subtes dalam menit (§2.3). */
  alokasiIdeal: Record<Subtes, number>;
}

export interface HasilAnalisis {
  alokasi: { subtes: Subtes; terpakaiMenit: number; idealMenit: number; selisihMenit: number }[];
  macet: { daftar: AttemptAnswer[]; jumlah: number; totalMenit: number; benar: number };
  segmen: { ke: number; dariMenit: number; sampaiMenit: number; dijawab: number; benar: number; akurasi: number | null }[];
  duaMenitTerakhir: { jumlah: number; benar: number; akurasi: number | null };
  urutanSubtes: Subtes[];
  kosong: { subtes: Subtes; tidakDibuka: number; dibukaTidakDijawab: number }[];
  temuan: string[];
}

const SUBTES: Subtes[] = ["TWK", "TIU", "TKP"];
const r1 = (x: number) => Math.round(x * 10) / 10;

export function isMacet(a: AttemptAnswer): boolean {
  return a.waktu_detik > 2 * a.waktu_target_detik;
}

export function analisisWaktu({ answers, mulaiAt, durasiMenit, alokasiIdeal }: InputAnalisis): HasilAnalisis {
  const t0 = new Date(mulaiAt).getTime();
  const tEnd = t0 + durasiMenit * 60_000;
  const menitDari = (iso: string) => (new Date(iso).getTime() - t0) / 60_000;

  const alokasi = SUBTES.map((s) => {
    const terpakai = answers.filter((a) => a.subtes === s).reduce((n, a) => n + a.waktu_detik, 0) / 60;
    return {
      subtes: s,
      terpakaiMenit: r1(terpakai),
      idealMenit: alokasiIdeal[s],
      selisihMenit: r1(terpakai - alokasiIdeal[s]),
    };
  });

  const daftarMacet = answers.filter(isMacet);
  const macet = {
    daftar: daftarMacet,
    jumlah: daftarMacet.length,
    totalMenit: r1(daftarMacet.reduce((n, a) => n + a.waktu_detik, 0) / 60),
    benar: daftarMacet.filter((a) => a.benar).length,
  };

  const dijawab = answers.filter((a) => a.opsi_dipilih_id != null && a.terakhir_diubah_at);
  const lebar = durasiMenit / 4;
  const segmen = [0, 1, 2, 3].map((i) => {
    const isi = dijawab.filter((a) => {
      const m = menitDari(a.terakhir_diubah_at!);
      // Jawaban tepat di batas akhir masuk segmen terakhir.
      const idx = Math.min(3, Math.max(0, Math.floor(m / lebar)));
      return idx === i;
    });
    const benar = isi.filter((a) => a.benar).length;
    return {
      ke: i + 1,
      dariMenit: i * lebar,
      sampaiMenit: (i + 1) * lebar,
      dijawab: isi.length,
      benar,
      akurasi: isi.length ? benar / isi.length : null,
    };
  });

  const akhir = dijawab.filter((a) => new Date(a.terakhir_diubah_at!).getTime() >= tEnd - 120_000);
  const duaMenitTerakhir = {
    jumlah: akhir.length,
    benar: akhir.filter((a) => a.benar).length,
    akurasi: akhir.length ? akhir.filter((a) => a.benar).length / akhir.length : null,
  };

  const pertama = SUBTES.map((s) => {
    const ts = answers
      .filter((a) => a.subtes === s && a.pertama_dibuka_at)
      .map((a) => new Date(a.pertama_dibuka_at!).getTime());
    return { s, t: ts.length ? Math.min(...ts) : Infinity };
  });
  const urutanSubtes = pertama.filter((p) => p.t !== Infinity).sort((a, b) => a.t - b.t).map((p) => p.s);

  const kosong = SUBTES.map((s) => {
    const k = answers.filter((a) => a.subtes === s && a.opsi_dipilih_id == null);
    return {
      subtes: s,
      tidakDibuka: k.filter((a) => a.jumlah_kunjungan === 0).length,
      dibukaTidakDijawab: k.filter((a) => a.jumlah_kunjungan > 0).length,
    };
  });

  const hasil: HasilAnalisis = { alokasi, macet, segmen, duaMenitTerakhir, urutanSubtes, kosong, temuan: [] };
  hasil.temuan = temuanUtama(hasil);
  return hasil;
}

/** Maks. 3 kalimat berbasis aturan. Hanya memakai angka yang ada di HasilAnalisis. */
export function temuanUtama(h: HasilAnalisis): string[] {
  const out: string[] = [];
  if (h.macet.jumlah > 0) {
    out.push(
      `${h.macet.jumlah} soal macet menghabiskan ${h.macet.totalMenit} menit; ${h.macet.benar} di antaranya benar. Terapkan aturan lewati jika > 2× waktu target.`,
    );
  }
  const paling = [...h.alokasi].sort((a, b) => b.selisihMenit - a.selisihMenit)[0];
  if (paling && paling.selisihMenit > 0) {
    out.push(
      `${paling.subtes} memakai ${paling.terpakaiMenit} menit, ${paling.selisihMenit} menit di atas alokasi ideal ${paling.idealMenit} menit.`,
    );
  }
  const kosongTerbanyak = [...h.kosong].sort(
    (a, b) => b.tidakDibuka + b.dibukaTidakDijawab - (a.tidakDibuka + a.dibukaTidakDijawab),
  )[0];
  const nKosong = kosongTerbanyak ? kosongTerbanyak.tidakDibuka + kosongTerbanyak.dibukaTidakDijawab : 0;
  if (nKosong > 0) {
    out.push(`${nKosong} soal ${kosongTerbanyak.subtes} kosong saat ujian berakhir.`);
  } else if (h.duaMenitTerakhir.jumlah >= 5) {
    out.push(
      `${h.duaMenitTerakhir.jumlah} soal dijawab di 2 menit terakhir, ${h.duaMenitTerakhir.benar} benar.`,
    );
  }
  return out.slice(0, 3);
}
