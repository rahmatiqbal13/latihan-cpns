import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Attempt, AttemptAnswer } from "@/lib/types";

// localStorage minimal untuk lingkungan Node.
beforeAll(() => {
  const m = new Map<string, string>();
  const ls = {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
  Object.assign(globalThis, { window: globalThis, localStorage: ls });
});

const { store, syncStore } = await import("@/lib/store");
const { selesaikan, selesaikanKedaluwarsa } = await import("@/lib/sesi");

const attempt = (id: string, p: Partial<Attempt> = {}): Attempt => ({
  id, package_id: null, model_id_drill: null, mode: "belajar", mulai_at: "2026-11-27T00:00:00.000Z",
  selesai_at: null, batas_waktu_at: null, skor_twk: null, skor_tiu: null, skor_tkp: null, status: "berjalan",
  judul: "x", items: [], urutan_opsi: [], baru: [], ...p,
});
const jawaban = (attempt_id: string, nomor: number, p: Partial<AttemptAnswer> = {}): AttemptAnswer => ({
  id: `${attempt_id}:${nomor}`, attempt_id, nomor, sumber_soal: "bank", question_id: "q1", question_versi: 1,
  model_id: "M", subtes: "TWK", topik: "t", opsi_dipilih_id: null, skor: 0, benar: false, urutan_opsi_ditampilkan: [],
  keyakinan: null, ditandai_ragu: false, waktu_detik: 0, waktu_target_detik: 30, jumlah_kunjungan: 0,
  pertama_dibuka_at: null, terakhir_diubah_at: null, penyebab_salah: null, penyebab_disarankan: null,
  pertama_kali: true, dijawab_at: null, ...p,
});

beforeEach(() => {
  syncStore.rekam(true);
  syncStore.kosongkan();
});

describe("store: hanya baris yang berubah", () => {
  it("baris sama tidak ditulis ulang dan tidak masuk outbox", () => {
    const rows = [jawaban("a", 0), jawaban("a", 1)];
    store.upsertAnswers(rows);
    expect(syncStore.jumlahMenunggu()).toBe(2);
    const u0 = store.get().answers[0].updated_at;
    syncStore.terkirim({ tabel: "answers", rows: store.get().answers });
    expect(syncStore.jumlahMenunggu()).toBe(0);

    // Simulasi menyimpan semua jawaban berkala; hanya yang waktunya berubah yang terkirim.
    store.upsertAnswers([jawaban("a", 0), jawaban("a", 1, { waktu_detik: 3.2 })]);
    expect(Object.keys(syncStore.outbox().answers)).toEqual(["a:1"]);
    expect(store.get().answers.find((x) => x.id === "a:0")!.updated_at).toBe(u0);
  });

  it("null dan undefined dianggap sama (baris dari server)", () => {
    store.upsertAnswers([jawaban("a", 0)]);
    syncStore.terkirim({ tabel: "answers", rows: store.get().answers });
    // Baris dari server: field opsional bernilai null, bukan tidak ada.
    store.upsertAnswers([{ ...jawaban("a", 0), template_id: null } as unknown as AttemptAnswer]);
    expect(syncStore.jumlahMenunggu()).toBe(0);
  });

  it("baris yang diubah lagi selama pengiriman tetap di outbox", () => {
    store.upsertAnswers([jawaban("a", 0)]);
    const terkirim = Object.values(syncStore.outbox().answers);
    store.upsertAnswers([{ ...jawaban("a", 0), waktu_detik: 9 }]);
    // updated_at bisa sama dalam milidetik yang sama; paksa berbeda.
    syncStore.terkirim({ tabel: "answers", rows: terkirim.map((r) => ({ ...r, updated_at: "1999-01-01T00:00:00.000Z" })) });
    expect(syncStore.jumlahMenunggu()).toBe(1);
  });

  it("mode lokal (tanpa sinkron) tidak mengisi outbox", () => {
    syncStore.rekam(false);
    store.upsertAttempt(attempt("x"));
    expect(syncStore.jumlahMenunggu()).toBe(0);
    expect(store.attempt("x")).toBeDefined();
  });
});

describe("syncStore.terapkanRemote: last-write-wins", () => {
  const kosong = { attempts: [], answers: [], reports: [], settings: null, reset_at: null };

  it("versi server lebih baru menimpa; lebih lama diabaikan", () => {
    store.upsertAttempt(attempt("x", { judul: "lokal" }));
    syncStore.terkirim({ tabel: "attempts", rows: store.get().attempts });
    syncStore.terapkanRemote({ ...kosong, attempts: [attempt("x", { judul: "lama", updated_at: "2000-01-01T00:00:00.000Z" })] });
    expect(store.attempt("x")!.judul).toBe("lokal");
    syncStore.terapkanRemote({ ...kosong, attempts: [attempt("x", { judul: "baru", updated_at: "2999-01-01T00:00:00.000Z" })] });
    expect(store.attempt("x")!.judul).toBe("baru");
  });

  it("baris yang masih di outbox tidak ditimpa server", () => {
    store.upsertAttempt(attempt("x", { judul: "lokal" }));
    syncStore.terapkanRemote({ ...kosong, attempts: [attempt("x", { judul: "server", updated_at: "2999-01-01T00:00:00.000Z" })] });
    expect(store.attempt("x")!.judul).toBe("lokal");
  });

  it("reset dari perangkat lain membuang data lokal yang lebih lama", () => {
    store.upsertAttempt(attempt("lama"));
    syncStore.terapkanRemote({ ...kosong, reset_at: "2999-01-01T00:00:00.000Z" });
    expect(store.get().attempts).toHaveLength(0);
    expect(syncStore.jumlahMenunggu()).toBe(0);
  });

  it("reset lokal diantrekan untuk server dan mengosongkan outbox baris", () => {
    store.upsertAttempt(attempt("x"));
    store.reset();
    const ob = syncStore.outbox();
    expect(ob.reset).toBeTruthy();
    expect(Object.keys(ob.attempts)).toHaveLength(0);
    expect(store.get().attempts).toHaveLength(0);
  });
});

describe("sinkron pertama: unggah data Fase 0", () => {
  it("antrekan baris yang belum ada di server, lewati yang sudah sama/lebih baru di server", () => {
    syncStore.rekam(false); // data lama dibuat tanpa sinkron
    store.upsertAttempt(attempt("hanya-lokal"));
    store.upsertAttempt(attempt("ada-di-server"));
    syncStore.rekam(true);
    const lokalUpdated = store.attempt("ada-di-server")!.updated_at!;
    syncStore.antrekanYangBelumAdaDiServer({
      attempts: [{ id: "ada-di-server", updated_at: lokalUpdated }],
      answers: [],
      reports: [],
      settings: null,
    });
    const ob = syncStore.outbox();
    expect(Object.keys(ob.attempts)).toEqual(["hanya-lokal"]);
    expect(ob.settings).toBeDefined(); // server belum punya settings
  });
});

describe("simulasi kedaluwarsa", () => {
  it("diselesaikan dengan waktu = batas, bukan saat aplikasi dibuka lagi", () => {
    const batas = "2026-01-01T01:40:00.000Z";
    store.upsertAttempt(attempt("s", { mode: "simulasi", batas_waktu_at: batas }));
    expect(selesaikanKedaluwarsa()).toBe(1);
    const a = store.attempt("s")!;
    expect(a.status).toBe("selesai");
    expect(a.selesai_at).toBe(batas);
    expect(selesaikan("s")!.selesai_at).toBe(batas); // idempoten
  });

  it("simulasi yang masih berjalan tidak disentuh", () => {
    store.upsertAttempt(attempt("s2", { mode: "simulasi", batas_waktu_at: "2999-01-01T00:00:00.000Z" }));
    expect(selesaikanKedaluwarsa()).toBe(0);
    expect(store.attempt("s2")!.status).toBe("berjalan");
  });
});
