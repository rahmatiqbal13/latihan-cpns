// Acceptance criteria PRD §4.6 yang belum tercakup tes lain.
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AttemptAnswer, PenyebabSalah } from "@/lib/types";

beforeAll(() => {
  const m = new Map<string, string>();
  Object.assign(globalThis, {
    window: globalThis,
    localStorage: {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
      removeItem: (k: string) => void m.delete(k),
      clear: () => m.clear(),
    },
  });
});

const { store, syncStore, answersCsv } = await import("@/lib/store");
const { mulaiPaket, jawabanKosong, pilihOpsi, soalDariItem } = await import("@/lib/sesi");
const { distribusiPenyebab } = await import("@/lib/progres");

beforeEach(() => syncStore.kosongkan());

describe("anti-hafalan: urutan opsi (§4.6)", () => {
  it("soal yang sama tampil 3 kali → urutan opsi berbeda dari tampilan sebelumnya (≥ 2 dari 3)", () => {
    const qid = "TWK-PAN-0001";
    const tampilan: string[][] = [];
    for (let k = 0; k < 3; k++) {
      const a = mulaiPaket("paket-1", "belajar");
      const i = a.items.findIndex((it) => it.sumber === "bank" && it.question_id === qid);
      expect(i).toBeGreaterThanOrEqual(0);
      tampilan.push(a.urutan_opsi[i]);
      // Jawab soal itu agar urutannya tercatat sebagai "terakhir dilihat".
      const q = soalDariItem(a.items[i])!;
      store.addAnswer({ ...pilihOpsi(jawabanKosong(a, i), q, q.opsi[0].id), dijawab_at: new Date().toISOString() });
    }
    const beda = [1, 2].filter((k) => tampilan[k].join() !== tampilan[k - 1].join()).length;
    expect(beda).toBe(2);
    // Kunci tetap dinilai benar di urutan mana pun.
    const q = soalDariItem({ sumber: "bank", question_id: qid })!;
    const kunci = q.opsi.find((o) => o.skor === 5)!.id;
    for (const u of tampilan) expect(u).toContain(kunci);
  });
});

describe("ekspor CSV (§4.3 L, §4.6)", () => {
  const PENYEBAB: (PenyebabSalah | null)[] = ["konsep", "hitung", null, "pengecoh", "konsep", "tkp_pasif", "baca", null, "konsep", "waktu"];
  const jawaban: AttemptAnswer[] = PENYEBAB.map((p, i) => ({
    id: `x:${i}`, attempt_id: "x", nomor: i, sumber_soal: "bank", question_id: `Q-${i}`, question_versi: 1,
    model_id: "M", subtes: p?.startsWith("tkp_") ? "TKP" : "TWK", topik: "Topik, dengan koma", opsi_dipilih_id: "a",
    skor: 0, benar: p == null, urutan_opsi_ditampilkan: ["a", "b"], keyakinan: "ragu", ditandai_ragu: false,
    waktu_detik: 12.5, waktu_target_detik: 30, jumlah_kunjungan: 1, pertama_dibuka_at: null, terakhir_diubah_at: null,
    penyebab_salah: p, penyebab_disarankan: null, pertama_kali: true, dijawab_at: "2026-11-30T01:00:00.000Z",
  }));

  // Parser CSV minimal (tanda kutip ganda RFC 4180), cukup untuk memverifikasi keluaran.
  function parse(csv: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [], cell = "", q = false;
    const s = csv.replace(/^﻿/, "");
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) {
        if (c === '"' && s[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\r" && s[i + 1] === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; }
      else cell += c;
    }
    row.push(cell); rows.push(row);
    return rows;
  }

  it("jumlah baris data = jumlah jawaban tercatat, dengan BOM agar terbaca Excel", () => {
    const csv = answersCsv(jawaban);
    expect(csv.startsWith("﻿")).toBe(true);
    const rows = parse(csv);
    expect(rows.length - 1).toBe(jawaban.length);
    expect(rows.every((r) => r.length === rows[0].length)).toBe(true);
    expect(rows[1][rows[0].indexOf("topik")]).toBe("Topik, dengan koma");
  });

  it("distribusi penyebab salah = hitungan manual dari CSV (selisih 0)", () => {
    const rows = parse(answersCsv(jawaban));
    const col = rows[0].indexOf("penyebab_salah");
    const manual = new Map<string, number>();
    for (const r of rows.slice(1)) if (r[col]) manual.set(r[col], (manual.get(r[col]) ?? 0) + 1);
    expect(Object.fromEntries(distribusiPenyebab(jawaban))).toEqual(Object.fromEntries(manual));
  });
});
