"use client";
// Penyimpanan data pemakaian.
// Fase 0: localStorage di perangkat ini. Fase 1: ganti implementasi dengan Supabase
// (skema di supabase/schema.sql) — bentuk data sama, komponen UI tidak perlu berubah.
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
}

interface Db {
  attempts: Attempt[];
  answers: AttemptAnswer[];
  reports: QuestionReport[];
  settings: Settings;
}

const KEY = "latihan-cpns:v1";
const EMPTY: Db = { attempts: [], answers: [], reports: [], settings: DEFAULT_SETTINGS };
let cache: Db | null = null;
const listeners = new Set<() => void>();

function load(): Db {
  if (cache) return cache;
  if (typeof window === "undefined") return EMPTY;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY, ...JSON.parse(raw) } : { ...EMPTY };
  } catch {
    cache = { ...EMPTY };
  }
  return cache!;
}

function save(next: Db) {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export const uid = () => crypto.randomUUID();

export const store = {
  get: load,
  upsertAttempt(a: Attempt) {
    const db = load();
    save({ ...db, attempts: [...db.attempts.filter((x) => x.id !== a.id), a] });
  },
  addAnswer(a: AttemptAnswer) {
    store.upsertAnswers([a]);
  },
  /** Simpan banyak jawaban sekaligus (satu kali tulis ke penyimpanan). */
  upsertAnswers(list: AttemptAnswer[]) {
    if (!list.length) return;
    const db = load();
    const ids = new Set(list.map((a) => a.id));
    save({ ...db, answers: [...db.answers.filter((x) => !ids.has(x.id)), ...list] });
  },
  updateReport(id: string, patch: Partial<QuestionReport>) {
    const db = load();
    save({ ...db, reports: db.reports.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  },
  attempt(id: string): Attempt | undefined {
    return load().attempts.find((a) => a.id === id);
  },
  answersOf(attemptId: string): AttemptAnswer[] {
    return load().answers.filter((a) => a.attempt_id === attemptId);
  },
  addReport(r: QuestionReport) {
    const db = load();
    save({ ...db, reports: [...db.reports, r] });
  },
  saveSettings(s: Settings) {
    save({ ...load(), settings: s });
  },
  reset() {
    save({ ...EMPTY, settings: load().settings });
  },
  /** Soal bank sudah pernah dikerjakan? (dasar flag pertama_kali) */
  pernahDikerjakan(questionId: string): boolean {
    return load().answers.some((a) => a.question_id === questionId);
  },
};

export function useDb(): Db {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === KEY) {
          cache = null;
          cb();
        }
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
