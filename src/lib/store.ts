"use client";
// Penyimpanan data pemakaian, local-first.
// - localStorage adalah salinan utama di perangkat: baca/tulis sinkron, UI tidak menunggu jaringan.
// - Setiap baris yang benar-benar berubah diberi updated_at dan masuk "outbox".
// - src/lib/sync.ts mengirim outbox ke Supabase dan menggabungkan data dari server (last-write-wins).
import { useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, type Attempt, type AttemptAnswer, type Settings } from "./types";

export interface QuestionReport {
  id: string;
  question_id?: string;
  question_versi?: number;
  template_id?: string;
  template_versi?: number;
  seed?: number;
  alasan: "kunci_salah" | "pembahasan_tidak_jelas" | "soal_ambigu" | "lainnya";
  catatan: string;
  status: "baru" | "direvisi";
  created_at: string;
  updated_at?: string;
}

export interface Db {
  attempts: Attempt[];
  answers: AttemptAnswer[];
  reports: QuestionReport[];
  settings: Settings;
  /** Waktu "Reset progres" terakhir yang sudah diterapkan di perangkat ini. */
  reset_at?: string;
}

export type Tabel = "attempts" | "answers" | "reports";
type Baris = { id: string; updated_at?: string };

/** Perubahan lokal yang belum terkirim ke server. Satu entri per id (versi terbaru saja). */
export interface Outbox {
  attempts: Record<string, Attempt>;
  answers: Record<string, AttemptAnswer>;
  reports: Record<string, QuestionReport>;
  settings?: Settings;
  /** Reset yang belum terkirim. */
  reset?: string;
}

const KEY = "latihan-cpns:v1";
const KEY_OUTBOX = "latihan-cpns:outbox:v1";
const EMPTY: Db = { attempts: [], answers: [], reports: [], settings: DEFAULT_SETTINGS };
const OUTBOX_KOSONG: Outbox = { attempts: {}, answers: {}, reports: {} };

let cache: Db | null = null;
let outboxCache: Outbox | null = null;
let galatSimpan: string | null = null;
/** Outbox hanya diisi saat sinkronisasi aktif (akun masuk); mode lokal tidak menggandakan data. */
let rekam = false;
const listeners = new Set<() => void>();
const writeHooks = new Set<() => void>();

const arr = <T,>(x: unknown): T[] =>
  Array.isArray(x) ? (x.filter((r) => r && typeof r === "object" && typeof r.id === "string") as T[]) : [];

function baca(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Data lama/rusak tidak boleh membuat aplikasi crash: ambil yang valid saja. */
function normalisasi(x: unknown): Db {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Db>;
  return {
    attempts: arr<Attempt>(o.attempts),
    answers: arr<AttemptAnswer>(o.answers),
    reports: arr<QuestionReport>(o.reports),
    settings: { ...DEFAULT_SETTINGS, ...(o.settings && typeof o.settings === "object" ? o.settings : {}) },
    ...(typeof o.reset_at === "string" ? { reset_at: o.reset_at } : {}),
  };
}

function load(): Db {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  cache = normalisasi(baca(KEY));
  return cache;
}

function loadOutbox(): Outbox {
  if (outboxCache) return outboxCache;
  if (typeof window === "undefined") return OUTBOX_KOSONG;
  const o = (baca(KEY_OUTBOX) ?? {}) as Partial<Outbox>;
  outboxCache = {
    attempts: o.attempts ?? {},
    answers: o.answers ?? {},
    reports: o.reports ?? {},
    ...(o.settings ? { settings: o.settings } : {}),
    ...(o.reset ? { reset: o.reset } : {}),
  };
  return outboxCache;
}

function tulis(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    galatSimpan = null;
  } catch (e) {
    // Penyimpanan penuh / diblokir: data tetap ada di memori (dan terkirim ke server bila masuk).
    galatSimpan = e instanceof Error ? e.message : String(e);
    console.error("Gagal menyimpan ke localStorage:", e);
  }
}

function save(next: Db, outbox?: Outbox) {
  cache = next;
  tulis(KEY, next);
  if (outbox && rekam) {
    outboxCache = outbox;
    tulis(KEY_OUTBOX, outbox);
    writeHooks.forEach((h) => h());
  }
  listeners.forEach((l) => l());
}

/** Sama isi (null dan undefined dianggap sama; updated_at diabaikan). */
function sama(a: object, b: object): boolean {
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  const keys = new Set([...Object.keys(x), ...Object.keys(y)]);
  keys.delete("updated_at");
  for (const k of keys) if (JSON.stringify(x[k] ?? null) !== JSON.stringify(y[k] ?? null)) return false;
  return true;
}

const now = () => new Date().toISOString();

/** Ganti/tambah baris; hanya yang berubah diberi updated_at baru dan masuk outbox. */
function upsertRows<T extends Baris>(tabel: Tabel, rows: T[]) {
  if (!rows.length) return;
  const db = load();
  const lama = new Map((db[tabel] as unknown as T[]).map((r) => [r.id, r]));
  const t = now();
  const berubah: T[] = [];
  for (const r of rows) {
    const prev = lama.get(r.id);
    if (prev && sama(prev, r)) continue;
    berubah.push({ ...r, updated_at: t });
  }
  if (!berubah.length) return;
  const ids = new Set(berubah.map((r) => r.id));
  const ob = loadOutbox();
  const antre = { ...(ob[tabel] as unknown as Record<string, T>) };
  for (const r of berubah) antre[r.id] = r;
  save(
    { ...db, [tabel]: [...(db[tabel] as unknown as T[]).filter((x) => !ids.has(x.id)), ...berubah] },
    { ...ob, [tabel]: antre },
  );
}

export const uid = () => crypto.randomUUID();

export const store = {
  get: load,
  upsertAttempt(a: Attempt) {
    upsertRows("attempts", [a]);
  },
  addAnswer(a: AttemptAnswer) {
    upsertRows("answers", [a]);
  },
  /** Simpan banyak jawaban sekaligus; baris yang tidak berubah dilewati. */
  upsertAnswers(list: AttemptAnswer[]) {
    upsertRows("answers", list);
  },
  updateReport(id: string, patch: Partial<QuestionReport>) {
    const r = load().reports.find((x) => x.id === id);
    if (r) upsertRows("reports", [{ ...r, ...patch }]);
  },
  attempt(id: string): Attempt | undefined {
    return load().attempts.find((a) => a.id === id);
  },
  answersOf(attemptId: string): AttemptAnswer[] {
    return load().answers.filter((a) => a.attempt_id === attemptId);
  },
  addReport(r: QuestionReport) {
    upsertRows("reports", [r]);
  },
  saveSettings(s: Settings) {
    const db = load();
    if (sama(db.settings, s)) return;
    const next = { ...s, updated_at: now() };
    save({ ...db, settings: next }, { ...loadOutbox(), settings: next });
  },
  /** Hapus semua sesi, jawaban, dan laporan (di semua perangkat bila tersinkron). Pengaturan tetap. */
  reset() {
    const t = now();
    const ob = loadOutbox();
    save(
      { ...EMPTY, settings: load().settings, reset_at: t },
      { ...OUTBOX_KOSONG, ...(ob.settings ? { settings: ob.settings } : {}), reset: t },
    );
  },
  /** Soal bank sudah pernah dikerjakan? (dasar flag pertama_kali) */
  pernahDikerjakan(questionId: string): boolean {
    return load().answers.some((a) => a.question_id === questionId);
  },
  /** Pesan galat terakhir saat menulis ke localStorage (null = baik). */
  galatSimpan: () => galatSimpan,
};

// ---------- Antarmuka untuk sync.ts ----------

export const syncStore = {
  outbox: loadOutbox,
  /** Mulai/berhenti mencatat perubahan lokal ke outbox. */
  rekam(aktif: boolean) {
    rekam = aktif;
  },
  jumlahMenunggu(): number {
    const o = loadOutbox();
    return (
      Object.keys(o.attempts).length + Object.keys(o.answers).length + Object.keys(o.reports).length +
      (o.settings ? 1 : 0) + (o.reset ? 1 : 0)
    );
  },
  /** Dipanggil setiap ada perubahan lokal baru di outbox. */
  onWrite(h: () => void) {
    writeHooks.add(h);
    return () => writeHooks.delete(h);
  },
  /** Buang dari outbox baris yang sudah terkirim — kecuali sudah diubah lagi selama pengiriman. */
  terkirim(p: { tabel?: Tabel; rows?: Baris[]; settings?: Settings; reset?: string }) {
    const ob = loadOutbox();
    const next: Outbox = { ...ob };
    if (p.tabel && p.rows) {
      const antre = { ...(ob[p.tabel] as Record<string, Baris>) };
      for (const r of p.rows) if (antre[r.id]?.updated_at === r.updated_at) delete antre[r.id];
      (next as unknown as Record<Tabel, Record<string, Baris>>)[p.tabel] = antre;
    }
    if (p.settings && ob.settings?.updated_at === p.settings.updated_at) delete next.settings;
    if (p.reset && ob.reset === p.reset) delete next.reset;
    outboxCache = next;
    tulis(KEY_OUTBOX, next);
    listeners.forEach((l) => l());
  },
  /**
   * Gabungkan data dari server. Baris yang masih menunggu di outbox tidak ditimpa
   * (versi lokal akan dikirim; server memilih yang terbaru).
   */
  terapkanRemote(r: {
    attempts: Attempt[];
    answers: AttemptAnswer[];
    reports: QuestionReport[];
    settings: Settings | null;
    reset_at: string | null;
  }) {
    let db = load();
    let ob = loadOutbox();
    // Reset dari perangkat lain: buang data lokal yang lebih tua dari reset itu.
    if (r.reset_at && r.reset_at > (db.reset_at ?? "")) {
      const ra = r.reset_at;
      const baru = <T extends Baris>(xs: T[]) => xs.filter((x) => (x.updated_at ?? "") >= ra);
      const baruRec = <T extends Baris>(m: Record<string, T>) =>
        Object.fromEntries(Object.entries(m).filter(([, x]) => (x.updated_at ?? "") >= ra));
      db = { ...db, attempts: baru(db.attempts), answers: baru(db.answers), reports: baru(db.reports), reset_at: ra };
      ob = { ...ob, attempts: baruRec(ob.attempts), answers: baruRec(ob.answers), reports: baruRec(ob.reports) };
    }
    const gabung = <T extends Baris>(lokal: T[], remote: T[], antre: Record<string, T>): T[] => {
      const m = new Map(lokal.map((x) => [x.id, x]));
      for (const x of remote) {
        if (antre[x.id]) continue;
        const l = m.get(x.id);
        if (!l || (l.updated_at ?? "") < (x.updated_at ?? "")) m.set(x.id, x);
      }
      return [...m.values()];
    };
    const settings =
      r.settings && !ob.settings && (db.settings.updated_at ?? "") < (r.settings.updated_at ?? "")
        ? { ...DEFAULT_SETTINGS, ...r.settings }
        : db.settings;
    const next: Db = {
      ...db,
      attempts: gabung(db.attempts, r.attempts, ob.attempts),
      answers: gabung(db.answers, r.answers, ob.answers),
      reports: gabung(db.reports, r.reports, ob.reports),
      settings,
    };
    outboxCache = ob;
    tulis(KEY_OUTBOX, ob);
    save(next);
  },
  /**
   * Sinkronisasi pertama di perangkat ini: antrekan baris lokal yang belum ada di server
   * atau lebih baru dari versi server (mis. data Fase 0).
   */
  antrekanYangBelumAdaDiServer(remote: { attempts: Baris[]; answers: Baris[]; reports: Baris[]; settings: Settings | null }) {
    const db = load();
    const ob = loadOutbox();
    const t = now();
    const pilih = <T extends Baris>(lokal: T[], rem: Baris[], antre: Record<string, T>) => {
      const m = new Map(rem.map((x) => [x.id, x.updated_at ?? ""]));
      const out = { ...antre };
      for (const x of lokal) {
        const ru = m.get(x.id);
        if (ru === undefined) out[x.id] = { ...x, updated_at: x.updated_at ?? t };
        else if ((x.updated_at ?? "") > ru) out[x.id] = x;
      }
      return out;
    };
    const next: Outbox = {
      ...ob,
      attempts: pilih(db.attempts, remote.attempts, ob.attempts),
      answers: pilih(db.answers, remote.answers, ob.answers),
      reports: pilih(db.reports, remote.reports, ob.reports),
    };
    if (!remote.settings && !next.settings) next.settings = { ...db.settings, updated_at: db.settings.updated_at ?? t };
    // Baris tanpa updated_at diberi stempel agar konsisten dengan yang dikirim.
    const stempel = <T extends Baris>(xs: T[], antre: Record<string, T>) => xs.map((x) => antre[x.id] ?? x);
    outboxCache = next;
    tulis(KEY_OUTBOX, next);
    save({
      ...db,
      attempts: stempel(db.attempts, next.attempts),
      answers: stempel(db.answers, next.answers),
      reports: stempel(db.reports, next.reports),
    });
    writeHooks.forEach((h) => h());
  },
  /** Kosongkan data lokal (dipakai bila perangkat ini sebelumnya milik akun lain). */
  kosongkan() {
    outboxCache = { ...OUTBOX_KOSONG };
    tulis(KEY_OUTBOX, outboxCache);
    save({ ...EMPTY });
  },
};

export function useDb(): Db {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) cache = null;
        if (e.key === KEY_OUTBOX) outboxCache = null;
        if (e.key === KEY || e.key === KEY_OUTBOX) cb();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    load,
    () => EMPTY,
  );
}

/** Ekspor CSV riwayat jawaban (PRD §4.3 L). */
export function answersCsv(answers: AttemptAnswer[]): string {
  const cols: (keyof AttemptAnswer)[] = [
    "dijawab_at", "attempt_id", "nomor", "sumber_soal", "question_id", "question_versi", "template_id", "template_versi",
    "seed", "subtes", "topik", "model_id", "opsi_dipilih_id", "skor", "benar", "keyakinan", "waktu_detik",
    "waktu_target_detik", "penyebab_salah", "penyebab_disarankan", "pertama_kali",
  ];
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "﻿" + [cols.join(","), ...answers.map((a) => cols.map((c) => esc(a[c])).join(","))].join("\r\n");
}
