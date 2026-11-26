import { describe, expect, it } from "vitest";
import { hitungSkor } from "@/lib/scoring";
import { hariBelajar, statusPenguasaan, tanggalJakarta } from "@/lib/progres";
import { analisisWaktu } from "@/lib/analisis-waktu";
import { DEFAULT_SETTINGS, type AttemptAnswer, type Question, type Subtes } from "@/lib/types";

function soal(subtes: Subtes, i: number): Question {
  const opsi =
    subtes === "TKP"
      ? [5, 4, 3, 2, 1].map((s, k) => ({ id: `o${k}`, teks: `${k}`, skor: s }))
      : [5, 0, 0, 0, 0].map((s, k) => ({ id: `o${k}`, teks: `${k}`, skor: s }));
  return {
    id: `${subtes}-${i}`, versi: 1, subtes, topik: "t", subtopik: "s", model_id: "M", tingkat: "sedang",
    teks: "?", opsi, pembahasan: "", cara_cepat: "x", jebakan: "", waktu_target_detik: 40,
  };
}
const tryout = [
  ...Array.from({ length: 30 }, (_, i) => soal("TWK", i)),
  ...Array.from({ length: 35 }, (_, i) => soal("TIU", i)),
  ...Array.from({ length: 45 }, (_, i) => soal("TKP", i)),
];

describe("penilaian", () => {
  it("semua benar = 550", () => {
    const r = hitungSkor(tryout.map((q) => ({ q, opsiId: "o0" })), DEFAULT_SETTINGS);
    expect(r.total).toBe(550);
    expect(r.lulusSemua).toBe(true);
  });
  it("semua kosong = 0", () => {
    expect(hitungSkor(tryout.map((q) => ({ q, opsiId: null })), DEFAULT_SETTINGS).total).toBe(0);
  });
  it("semua opsi terakhir: TWK/TIU 0, TKP 45", () => {
    const r = hitungSkor(tryout.map((q) => ({ q, opsiId: "o4" })), DEFAULT_SETTINGS);
    expect(r.total).toBe(45);
  });
  it("campuran tepat di ambang batas", () => {
    // TWK 13 benar = 65, TIU 16 benar = 80, TKP: 31×4 + 14×3 = 166
    const pilih = (q: Question, i: number) => {
      if (q.subtes === "TWK") return i < 13 ? "o0" : "o1";
      if (q.subtes === "TIU") return i < 30 + 16 ? "o0" : null;
      return i < 65 + 31 ? "o1" : "o2";
    };
    const r = hitungSkor(tryout.map((q, i) => ({ q, opsiId: pilih(q, i) })), DEFAULT_SETTINGS);
    expect(r.per.map((p) => p.skor)).toEqual([65, 80, 166]);
    expect(r.lulusSemua).toBe(true);
  });
  it("ambang diubah langsung berlaku", () => {
    const r = hitungSkor(tryout.map((q) => ({ q, opsiId: "o1" })), { ...DEFAULT_SETTINGS, ambang_tkp: 181 });
    expect(r.per[2].skor).toBe(180);
    expect(r.per[2].lulus).toBe(false);
  });
});

function jawab(p: Partial<AttemptAnswer>): AttemptAnswer {
  return {
    id: Math.random().toString(), attempt_id: "a", nomor: 0, sumber_soal: "bank", model_id: "M", subtes: "TIU", topik: "t",
    opsi_dipilih_id: "o0", skor: 5, benar: true, urutan_opsi_ditampilkan: [], keyakinan: "yakin", ditandai_ragu: false,
    waktu_detik: 30, waktu_target_detik: 40, jumlah_kunjungan: 1, pertama_dibuka_at: null, terakhir_diubah_at: null,
    penyebab_salah: null, penyebab_disarankan: null, pertama_kali: true, dijawab_at: "2026-11-24T03:00:00Z", ...p,
  };
}

describe("status penguasaan", () => {
  it("< 10 jawaban → belum cukup data", () => {
    expect(statusPenguasaan(Array.from({ length: 9 }, () => jawab({})))).toBe("belum_cukup_data");
  });
  it("≥ 80% dan cepat → dikuasai", () => {
    const xs = Array.from({ length: 10 }, (_, i) => jawab({ benar: i < 8 }));
    expect(statusPenguasaan(xs)).toBe("dikuasai");
  });
  it("≥ 80% tapi lambat → hampir", () => {
    const xs = Array.from({ length: 10 }, () => jawab({ waktu_detik: 50 }));
    expect(statusPenguasaan(xs)).toBe("hampir");
  });
  it("60–79% → hampir; < 60% → perlu latihan", () => {
    expect(statusPenguasaan(Array.from({ length: 10 }, (_, i) => jawab({ benar: i < 6 })))).toBe("hampir");
    expect(statusPenguasaan(Array.from({ length: 10 }, (_, i) => jawab({ benar: i < 5 })))).toBe("perlu_latihan");
  });
});

describe("hari belajar (Asia/Jakarta)", () => {
  it("batas pukul 00.00 WIB", () => {
    // 23.50 WIB tgl 24 = 16.50Z; 00.10 WIB tgl 25 = 17.10Z
    expect(tanggalJakarta("2026-11-24T16:50:00Z")).toBe("2026-11-24");
    expect(tanggalJakarta("2026-11-24T17:10:00Z")).toBe("2026-11-25");
    const xs = [
      jawab({ dijawab_at: "2026-11-24T16:50:00Z", waktu_detik: 15 * 60 }),
      jawab({ dijawab_at: "2026-11-24T17:10:00Z", waktu_detik: 15 * 60 }),
    ];
    expect(hariBelajar(xs, 20).size).toBe(0); // terbelah di dua tanggal, masing-masing < 20 menit
    xs.push(jawab({ dijawab_at: "2026-11-24T17:30:00Z", waktu_detik: 5 * 60 }));
    expect([...hariBelajar(xs, 20)]).toEqual(["2026-11-25"]);
  });
});

describe("analisis waktu", () => {
  const mulai = "2026-11-24T01:00:00Z";
  const at = (menit: number) => new Date(Date.parse(mulai) + menit * 60_000).toISOString();
  const answers = [
    jawab({ subtes: "TWK", waktu_detik: 100, waktu_target_detik: 40, terakhir_diubah_at: at(2), pertama_dibuka_at: at(0) }),
    jawab({ subtes: "TWK", waktu_detik: 80, waktu_target_detik: 40, terakhir_diubah_at: at(30), pertama_dibuka_at: at(1), benar: false }),
    jawab({ subtes: "TIU", waktu_detik: 200, waktu_target_detik: 60, terakhir_diubah_at: at(99), pertama_dibuka_at: at(5) }),
    jawab({ subtes: "TKP", opsi_dipilih_id: null, jumlah_kunjungan: 0, benar: false, waktu_detik: 0, pertama_dibuka_at: null }),
  ];
  const h = analisisWaktu({ answers, mulaiAt: mulai, durasiMenit: 100, alokasiIdeal: { TWK: 20, TIU: 35, TKP: 26 } });

  it("soal macet = tepat waktu > 2× target", () => {
    expect(h.macet.jumlah).toBe(2); // 100>80 ya, 80>80 tidak, 200>120 ya
    expect(h.macet.benar).toBe(2);
  });
  it("segmen berdasarkan waktu terakhir diubah", () => {
    expect(h.segmen.map((s) => s.dijawab)).toEqual([1, 1, 0, 1]);
  });
  it("2 menit terakhir, urutan subtes, kosong", () => {
    expect(h.duaMenitTerakhir.jumlah).toBe(1);
    expect(h.urutanSubtes).toEqual(["TWK", "TIU"]);
    expect(h.kosong.find((k) => k.subtes === "TKP")!.tidakDibuka).toBe(1);
  });
  it("temuan hanya memakai angka yang tampil", () => {
    expect(h.temuan.length).toBeLessThanOrEqual(3);
    const angkaTampil = new Set(
      JSON.stringify({ ...h, temuan: [] }).match(/\d+(\.\d+)?/g)!.map(String),
    );
    for (const t of h.temuan) for (const n of t.match(/\d+(\.\d+)?/g) ?? []) {
      if (n === "2") continue; // "2×" adalah aturan, bukan angka hasil
      expect(angkaTampil.has(n), `angka ${n} di "${t}"`).toBe(true);
    }
  });
});
