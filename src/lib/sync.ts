"use client";
// Sinkronisasi localStorage ⇄ Supabase (Fase 1).
// - Tanpa NEXT_PUBLIC_SUPABASE_* → mode "lokal" (perilaku Fase 0).
// - Tarik: semua baris milik akun, digabung last-write-wins (store.syncStore.terapkanRemote).
// - Kirim: hanya baris di outbox, dikelompokkan, ditunda sebentar agar simulasi tidak mengirim tiap 2 detik.
import { useSyncExternalStore } from "react";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { syncStore, type QuestionReport, type Tabel } from "./store";
import type { Attempt, AttemptAnswer, Settings } from "./types";

export type Fase = "lokal" | "memuat" | "perlu_masuk" | "siap";

export interface StatusSync {
  fase: Fase;
  email: string | null;
  menunggu: number;
  sedangKirim: boolean;
  galat: string | null;
  terakhirSinkron: string | null;
}

const URL_SB = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY_SB = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const KEY_USER = "latihan-cpns:sync-user";
const TABEL_DB: Record<Tabel, string> = { attempts: "attempts", answers: "attempt_answers", reports: "question_reports" };
const TUNDA_KIRIM_MS = 5_000;
const JEDA_TARIK_MS = 60_000;
const UKURAN_BATCH = 500;
const BATAS_TUNGGU_AWAL_MS = 10_000;

let sb: SupabaseClient | null = null;
let status: StatusSync = {
  fase: URL_SB && KEY_SB ? "memuat" : "lokal",
  email: null,
  menunggu: 0,
  sedangKirim: false,
  galat: null,
  terakhirSinkron: null,
};
const listeners = new Set<() => void>();
let mulai = false;
let userId: string | null = null;
let timerKirim: ReturnType<typeof setTimeout> | null = null;
let kirimBerjalan: Promise<void> | null = null;
let terakhirTarik = 0;
let lepas: (() => void)[] = [];

function set(p: Partial<StatusSync>) {
  status = { ...status, ...p, menunggu: syncStore.jumlahMenunggu() };
  listeners.forEach((l) => l());
}

export function supabase(): SupabaseClient | null {
  if (!sb && URL_SB && KEY_SB) sb = createClient(URL_SB, KEY_SB);
  return sb;
}

const pesan = (e: unknown) =>
  e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e);

// ---------- Tarik ----------

async function ambilSemua<T>(tabel: string): Promise<T[]> {
  const out: T[] = [];
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await supabase()!.from(tabel).select("*").order("id").range(dari, dari + 999);
    if (error) throw error;
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return out;
  }
}

const OPSIONAL = new Set(["question_id", "question_versi", "template_id", "template_versi", "seed"]);
const WAKTU = new Set([
  "updated_at", "created_at", "reset_at", "mulai_at", "selesai_at", "batas_waktu_at",
  "pertama_dibuka_at", "terakhir_diubah_at", "dijawab_at",
]);

/**
 * Kolom server → bentuk lokal: buang user_id, null → undefined untuk field opsional,
 * dan timestamptz Postgres ("…+00:00", mikrodetik) → ISO JS ("…Z") agar bisa dibandingkan sebagai teks.
 */
function bersihkan<T>(row: Record<string, unknown>): T {
  const r = { ...row };
  delete r.user_id;
  for (const k of Object.keys(r)) {
    const v = r[k];
    if (v === null && OPSIONAL.has(k)) delete r[k];
    else if (typeof v === "string" && WAKTU.has(k)) r[k] = new Date(v).toISOString();
  }
  return r as T;
}

async function tarik(pertamaKali: boolean) {
  const [attempts, answers, reports, settingsRows] = await Promise.all([
    ambilSemua<Record<string, unknown>>("attempts"),
    ambilSemua<Record<string, unknown>>("attempt_answers"),
    ambilSemua<Record<string, unknown>>("question_reports"),
    supabase()!.from("settings").select("*").then(({ data, error }) => {
      if (error) throw error;
      return data ?? [];
    }),
  ]);
  const s = settingsRows[0]
    ? bersihkan<Settings & { reset_at?: string | null; updated_at: string }>(settingsRows[0])
    : undefined;
  const remote = {
    attempts: attempts.map((r) => bersihkan<Attempt>(r)),
    answers: answers.map((r) => bersihkan<AttemptAnswer>(r)),
    reports: reports.map((r) => bersihkan<QuestionReport>(r)),
    settings: s
      ? {
          ambang_twk: s.ambang_twk,
          ambang_tiu: s.ambang_tiu,
          ambang_tkp: s.ambang_tkp,
          ambang_hari_belajar_menit: s.ambang_hari_belajar_menit,
          nama_peserta: s.nama_peserta ?? "",
          target_formasi: s.target_formasi ?? "",
          tanggal_ujian: s.tanggal_ujian ?? "",
          target_hari_minggu: s.target_hari_minggu ?? 4,
          updated_at: s.updated_at,
        }
      : null,
    reset_at: s?.reset_at ?? null,
  };
  syncStore.terapkanRemote(remote);
  if (pertamaKali) syncStore.antrekanYangBelumAdaDiServer(remote);
  terakhirTarik = Date.now();
}

// ---------- Kirim ----------

/** Galat Supabase → pesan yang bisa ditindaklanjuti di layar Pengaturan. */
function galatTabel(tabel: string, e: { message?: string; code?: string }) {
  const m = e.message ?? String(e);
  // PGRST204/42703: kolom tidak dikenal → skema database tertinggal dari aplikasi.
  const skema = e.code === "PGRST204" || e.code === "42703" || /column .* does not exist|Could not find the '.*' column/i.test(m);
  return new Error(skema ? `Skema database ${tabel} belum lengkap; jalankan migrasi terbaru di supabase/migrations (${m})` : `${tabel}: ${m}`);
}

async function kirimTabel(db: SupabaseClient, tabel: Tabel, rows: { id: string; updated_at?: string }[]) {
  for (let i = 0; i < rows.length; i += UKURAN_BATCH) {
    const batch = rows.slice(i, i + UKURAN_BATCH);
    const { error } = await db.from(TABEL_DB[tabel]).upsert(batch);
    if (error?.code === "23503" && tabel === "answers") {
      // Ada jawaban yang sesinya sudah tidak ada di server (di-reset dari perangkat lain).
      // Kirim satu per satu; yang yatim dibuang, sisanya tetap tersimpan.
      for (const row of batch) {
        const r = await db.from(TABEL_DB[tabel]).upsert(row);
        if (r.error?.code === "23503") console.warn("Jawaban tanpa sesi di server dibuang:", row.id);
        else if (r.error) throw galatTabel(TABEL_DB[tabel], r.error);
      }
    } else if (error) {
      throw galatTabel(TABEL_DB[tabel], error);
    }
    syncStore.terkirim({ tabel, rows: batch });
  }
}

async function kirimSekali() {
  const db = supabase();
  if (!db || !userId) return;
  const ob = syncStore.outbox();
  const galat: Error[] = [];

  // Reset harus terkirim lebih dulu: baris setelah reset tidak boleh ikut terhapus.
  if (ob.reset) {
    const { error } = await db.rpc("reset_progres", { p_reset_at: ob.reset });
    if (error) throw galatTabel("reset_progres", error);
    syncStore.terkirim({ reset: ob.reset });
  }
  // Pengaturan berdiri sendiri: kegagalannya tidak boleh menahan sesi dan jawaban.
  if (ob.settings) {
    const { updated_at, ambang_twk, ambang_tiu, ambang_tkp, ambang_hari_belajar_menit } = ob.settings;
    const { nama_peserta, target_formasi, tanggal_ujian, target_hari_minggu } = ob.settings;
    const dasar = { user_id: userId, ambang_twk, ambang_tiu, ambang_tkp, ambang_hari_belajar_menit, updated_at };
    let { error } = await db
      .from("settings")
      .upsert({ ...dasar, nama_peserta, target_formasi, tanggal_ujian: tanggal_ujian || null, target_hari_minggu });
    // Kolom profil belum ada (migrasi 20261201 belum dijalankan): kirim ambang saja, profil tetap di perangkat.
    if (error && (error.code === "PGRST204" || error.code === "42703")) {
      ({ error } = await db.from("settings").upsert(dasar));
    }
    if (error) galat.push(galatTabel("settings", error));
    else syncStore.terkirim({ settings: ob.settings });
  }
  // Sesi sebelum jawaban (foreign key); jawaban hanya dikirim bila sesinya berhasil.
  try {
    await kirimTabel(db, "attempts", Object.values(ob.attempts));
    await kirimTabel(db, "answers", Object.values(ob.answers));
  } catch (e) {
    galat.push(e as Error);
  }
  try {
    await kirimTabel(db, "reports", Object.values(ob.reports));
  } catch (e) {
    galat.push(e as Error);
  }
  if (galat.length) throw new Error(galat.map((e) => e.message).join(" · "));
}

/** Kirim outbox sekarang. Pemanggilan bersamaan digabung. */
export function kirim(): Promise<void> {
  if (timerKirim) {
    clearTimeout(timerKirim);
    timerKirim = null;
  }
  if (kirimBerjalan) return kirimBerjalan;
  if (!userId || syncStore.jumlahMenunggu() === 0) return Promise.resolve();
  set({ sedangKirim: true });
  kirimBerjalan = kirimSekali()
    .then(() => set({ galat: null, terakhirSinkron: new Date().toISOString() }))
    .catch((e) => {
      set({ galat: pesan(e) });
      jadwalkanKirim(30_000); // coba lagi nanti
    })
    .finally(() => {
      kirimBerjalan = null;
      set({ sedangKirim: false });
      // Ada perubahan baru selama mengirim → jadwalkan lagi.
      if (syncStore.jumlahMenunggu() > 0 && !timerKirim && !status.galat) jadwalkanKirim();
    });
  return kirimBerjalan;
}

function jadwalkanKirim(ms = TUNDA_KIRIM_MS) {
  if (timerKirim || !userId) return;
  timerKirim = setTimeout(() => {
    timerKirim = null;
    void kirim();
  }, ms);
}

/** Tarik lalu kirim (tombol "Sinkronkan sekarang", tab kembali aktif). */
export async function sinkronkan(paksa = false) {
  if (!userId) return;
  if (!paksa && Date.now() - terakhirTarik < JEDA_TARIK_MS) return void kirim();
  try {
    await kirim();
    await tarik(false);
    set({ galat: null, terakhirSinkron: new Date().toISOString() });
  } catch (e) {
    set({ galat: pesan(e) });
  }
}

// ---------- Siklus sesi masuk ----------

async function mulaiUntuk(session: Session) {
  if (userId === session.user.id) return;
  userId = session.user.id;
  const sebelumnya = localStorage.getItem(KEY_USER);
  const pertamaKali = sebelumnya !== userId;
  if (sebelumnya && sebelumnya !== userId) syncStore.kosongkan(); // data akun lain

  syncStore.rekam(true);
  set({ email: session.user.email ?? null, fase: pertamaKali ? "memuat" : "siap" });

  const awal = (async () => {
    try {
      await tarik(pertamaKali);
      localStorage.setItem(KEY_USER, userId!);
      set({ galat: null, terakhirSinkron: new Date().toISOString() });
    } catch (e) {
      set({ galat: pesan(e) });
    }
  })();
  if (pertamaKali) {
    // Jangan menahan layar selamanya bila jaringan lambat/offline.
    await Promise.race([awal, new Promise((r) => setTimeout(r, BATAS_TUNGGU_AWAL_MS))]);
    set({ fase: "siap" });
  }
  await awal;
  void kirim();

  const onVis = () => {
    if (document.visibilityState === "visible") void sinkronkan();
    else void kirim();
  };
  const onOnline = () => void sinkronkan(true);
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("online", onOnline);
  const lepasWrite = syncStore.onWrite(() => {
    set({});
    jadwalkanKirim();
  });
  lepas = [
    () => document.removeEventListener("visibilitychange", onVis),
    () => window.removeEventListener("online", onOnline),
    () => void lepasWrite(),
  ];
}

function berhenti() {
  lepas.forEach((f) => f());
  lepas = [];
  userId = null;
  syncStore.rekam(false);
  if (timerKirim) clearTimeout(timerKirim);
  timerKirim = null;
  set({ fase: "perlu_masuk", email: null });
}

function inisialisasi() {
  if (mulai || typeof window === "undefined") return;
  mulai = true;
  const db = supabase();
  if (!db) return;
  db.auth.onAuthStateChange((event, session) => {
    // Jangan memanggil Supabase langsung di dalam callback ini (bisa deadlock): tunda ke tick berikutnya.
    setTimeout(() => {
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) void mulaiUntuk(session);
      else if (event === "INITIAL_SESSION" && !session) set({ fase: "perlu_masuk" });
      else if (event === "SIGNED_OUT") berhenti();
    }, 0);
  });
}

// ---------- API untuk UI ----------

export async function masuk(email: string, password: string): Promise<string | null> {
  const db = supabase();
  if (!db) return "Supabase belum dikonfigurasi.";
  const { error } = await db.auth.signInWithPassword({ email, password });
  return error ? (error.message === "Invalid login credentials" ? "Email atau kata sandi salah." : error.message) : null;
}

export async function keluar() {
  await kirim().catch(() => {});
  await supabase()?.auth.signOut();
}

export function useSync(): StatusSync {
  return useSyncExternalStore(
    (cb) => {
      inisialisasi();
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
    () => status,
  );
}
