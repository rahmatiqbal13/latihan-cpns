import { describe, expect, it } from "vitest";
import { SOAL } from "@/lib/content";
import { itemsKelemahan, jawabanTerhitung, opsiTampil, pilihOpsi, soalDariItem } from "@/lib/sesi";
import type { Attempt, AttemptAnswer } from "@/lib/types";

const jawab = (question_id: string, benar: boolean, attempt_id = "x"): AttemptAnswer => ({
  id: `${attempt_id}:${question_id}`, attempt_id, nomor: 0, sumber_soal: "bank", question_id, question_versi: 1,
  model_id: "TWK-UUD-01", subtes: "TWK", topik: "Pilar Negara", opsi_dipilih_id: "a", skor: benar ? 5 : 0, benar,
  urutan_opsi_ditampilkan: [], keyakinan: "yakin", ditandai_ragu: false, waktu_detik: 30, waktu_target_detik: 30,
  jumlah_kunjungan: 1, pertama_dibuka_at: null, terakhir_diubah_at: null, penyebab_salah: null,
  penyebab_disarankan: null, pertama_kali: true, dijawab_at: "2026-11-25T01:00:00Z",
});

describe("Latihan Kelemahan (§4.3 F, §4.6)", () => {
  it("model ber-generator → 100% soal generator", () => {
    const items = itemsKelemahan("NUM-DER-03", []);
    expect(items.length).toBe(10);
    expect(items.every((i) => i.sumber === "generator")).toBe(true);
  });

  it("model bank → soal belum dikerjakan didahulukan (≥ 70% bila stok ada)", () => {
    const semua = SOAL.filter((q) => q.model_id === "TWK-UUD-01");
    expect(semua.length).toBeGreaterThan(3);
    const sudah = semua.slice(0, 2).map((q) => jawab(q.id, false));
    const items = itemsKelemahan("TWK-UUD-01", sudah);
    const ids = items.map((i) => (i.sumber === "bank" ? i.question_id : ""));
    const belum = ids.filter((id) => !sudah.some((a) => a.question_id === id));
    expect(belum.length / ids.length).toBeGreaterThanOrEqual(0.7);
    // Soal yang sudah dikerjakan hanya muncul setelah semua yang belum.
    const pertamaUlang = ids.findIndex((id) => sudah.some((a) => a.question_id === id));
    expect(pertamaUlang).toBeGreaterThanOrEqual(belum.length);
  });
});

describe("opsi & penilaian", () => {
  it("urutan opsi yang ditampilkan tidak mengubah kunci", () => {
    const q = soalDariItem({ sumber: "bank", question_id: SOAL[0].id })!;
    const kunci = q.opsi.find((o) => o.skor === 5)!.id;
    const urut = [...q.opsi.map((o) => o.id)].reverse();
    expect(opsiTampil(q, urut).map((o) => o.id)).toEqual(urut);
    expect(pilihOpsi(jawab(q.id, false), q, kunci).benar).toBe(true);
    expect(pilihOpsi(jawab(q.id, true), q, null).skor).toBe(0);
  });
});

describe("jawabanTerhitung", () => {
  it("abaikan jawaban simulasi yang sesinya belum selesai", () => {
    const at = (id: string, status: Attempt["status"]): Attempt => ({
      id, package_id: null, model_id_drill: null, mode: "simulasi", judul: "", mulai_at: "", selesai_at: null,
      batas_waktu_at: null, skor_twk: null, skor_tiu: null, skor_tkp: null, status, items: [], urutan_opsi: [], baru: [],
    });
    const xs = [jawab("A", true, "jalan"), jawab("B", true, "beres")];
    expect(jawabanTerhitung([at("jalan", "berjalan"), at("beres", "selesai")], xs).map((a) => a.question_id)).toEqual(["B"]);
  });
});
