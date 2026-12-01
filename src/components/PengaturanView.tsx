"use client";
// Pengaturan (PRD §4.3 K, L, I): ambang batas, hari belajar, ekspor CSV, laporan soal, reset.
import { useState } from "react";
import { Check, Download, RefreshCw } from "lucide-react";
import { SOAL_BY_ID } from "@/lib/content";
import { NILAI_MAKS } from "@/lib/scoring";
import { answersCsv, store, useDb } from "@/lib/store";
import { keluar, sinkronkan, useSync } from "@/lib/sync";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/types";
import { Card, H1, H2 } from "./ui";

const ALASAN: Record<string, string> = {
  kunci_salah: "Kunci salah",
  pembahasan_tidak_jelas: "Pembahasan tidak jelas",
  soal_ambigu: "Soal ambigu",
  lainnya: "Lainnya",
};

export function PengaturanView() {
  const db = useDb();
  const sync = useSync();
  const [resetLangkah, setResetLangkah] = useState(0);
  const [ketik, setKetik] = useState("");
  const tersinkron = sync.fase !== "lokal";

  function unduh() {
    const blob = new Blob([answersCsv(db.answers)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `riwayat-jawaban-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(a);
    a.click();
    a.remove();
    // Safari butuh URL tetap hidup sebentar setelah klik.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const laporan = [...db.reports].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const baru = laporan.filter((r) => r.status === "baru");

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <H1>Pengaturan</H1>

      {/* Di-key dengan updated_at: bila pengaturan berubah dari perangkat lain, form ikut diperbarui. */}
      <FormProfil key={`p${db.settings.updated_at ?? "awal"}`} settings={db.settings} />
      <FormAmbang key={db.settings.updated_at ?? "awal"} settings={db.settings} />

      {tersinkron && <KartuSinkron />}

      <Card>
        <H2>Ekspor data</H2>
        <p className="mb-3 text-sm text-muted">
          {db.answers.length} jawaban tercatat. CSV memuat model_id dan penyebab_salah; bisa dibuka di Excel.
        </p>
        <button
          type="button"
          onClick={unduh}
          disabled={!db.answers.length}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 font-medium disabled:opacity-40"
        >
          <Download size={16} aria-hidden /> Unduh CSV
        </button>
      </Card>

      <Card>
        <H2>Soal dilaporkan · perlu direvisi ({baru.length})</H2>
        {!laporan.length ? (
          <p className="text-sm text-muted">Belum ada laporan.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {laporan.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {r.question_id
                      ? `${r.question_id} v${r.question_versi}`
                      : `${r.template_id} v${r.template_versi} · seed ${r.seed}`}
                    <span className="ml-2 font-normal text-muted">{ALASAN[r.alasan]}</span>
                  </p>
                  {r.question_id && <p className="line-clamp-1 text-muted">{SOAL_BY_ID.get(r.question_id)?.teks}</p>}
                  {r.catatan && <p className="mt-0.5">“{r.catatan}”</p>}
                </div>
                {r.status === "baru" ? (
                  <button
                    type="button"
                    onClick={() => store.updateReport(r.id, { status: "direvisi" })}
                    className="min-h-9 rounded-lg border border-line-strong px-2.5"
                  >
                    Tandai direvisi
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-success">
                    <Check size={14} aria-hidden /> Direvisi
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="border-danger/30">
        <H2>Reset progres</H2>
        <p className="mb-3 text-sm text-muted">Menghapus semua sesi, jawaban, dan laporan{tersinkron ? " di semua perangkat yang memakai akun ini" : " di perangkat ini"}. Pengaturan tetap. Unduh CSV dulu sebagai cadangan.</p>
        {resetLangkah === 0 && (
          <button type="button" onClick={() => setResetLangkah(1)} className="min-h-11 rounded-lg border border-danger/30 px-4 font-medium text-danger">
            Reset progres…
          </button>
        )}
        {resetLangkah === 1 && (
          <div className="space-y-2">
            <label className="block text-sm">
              Ketik <b>RESET</b> untuk konfirmasi:
              <input
                value={ketik}
                onChange={(e) => setKetik(e.target.value)}
                className="mt-1 block min-h-11 w-40 rounded-xl bg-surface-3 px-3 shadow-[inset_0_0_0_1px_var(--line)]"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={ketik !== "RESET"}
                onClick={() => {
                  store.reset();
                  setResetLangkah(0);
                  setKetik("");
                }}
                className="min-h-11 rounded-lg bg-danger px-4 font-medium text-white disabled:opacity-40"
              >
                Hapus semua progres
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetLangkah(0);
                  setKetik("");
                }}
                className="min-h-11 rounded-xl border border-line-strong px-4"
              >
                Batal
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

const INPUT = "min-h-11 w-full rounded-xl bg-surface-3 px-3 shadow-[inset_0_0_0_1px_var(--line)]";

/** Profil peserta: sapaan, target formasi, tanggal ujian (hitung mundur), target hari belajar per minggu. */
function FormProfil({ settings }: { settings: Settings }) {
  const [form, setForm] = useState({
    nama_peserta: settings.nama_peserta,
    target_formasi: settings.target_formasi,
    tanggal_ujian: settings.tanggal_ujian,
    target_hari_minggu: settings.target_hari_minggu,
  });
  const [tersimpan, setTersimpan] = useState(false);
  const ubah = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm({ ...form, [k]: v });
    setTersimpan(false);
  };
  const valid = form.target_hari_minggu >= 1 && form.target_hari_minggu <= 7;
  return (
    <Card>
      <H2>Profil &amp; target</H2>
      <p className="mb-3 text-sm text-muted">Dipakai untuk sapaan, hitung mundur ujian, dan target mingguan di Beranda.</p>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          store.saveSettings({ ...settings, ...form, nama_peserta: form.nama_peserta.trim(), target_formasi: form.target_formasi.trim() });
          setTersimpan(true);
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block font-medium">Nama panggilan</span>
            <input value={form.nama_peserta} maxLength={40} onChange={(e) => ubah("nama_peserta", e.target.value)} className={INPUT} placeholder="mis. Rahmat" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Target formasi</span>
            <input value={form.target_formasi} maxLength={80} onChange={(e) => ubah("target_formasi", e.target.value)} className={INPUT} placeholder="mis. Analis Kebijakan Ahli Pertama" />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Tanggal ujian SKD</span>
            <input type="date" value={form.tanggal_ujian} onChange={(e) => ubah("tanggal_ujian", e.target.value)} className={`${INPUT} tabular`} />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">Target hari belajar per minggu</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={7}
              value={form.target_hari_minggu}
              onChange={(e) => ubah("target_hari_minggu", Number(e.target.value))}
              className={`${INPUT} tabular`}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!valid} className="min-h-11 rounded-full bg-accent px-5 font-bold text-white hover:bg-accent-hover disabled:opacity-40">
            Simpan profil
          </button>
          {tersimpan && (
            <span className="inline-flex items-center gap-1 text-sm text-success">
              <Check size={15} aria-hidden /> Tersimpan
            </span>
          )}
        </div>
      </form>
    </Card>
  );
}

function FormAmbang({ settings }: { settings: Settings }) {
  const [form, setForm] = useState<Settings>(settings);
  const [tersimpan, setTersimpan] = useState(false);
  const ubah = (k: keyof Settings, v: string) => {
    setForm({ ...form, [k]: Number(v) });
    setTersimpan(false);
  };
  const valid =
    form.ambang_twk >= 0 && form.ambang_twk <= NILAI_MAKS.TWK &&
    form.ambang_tiu >= 0 && form.ambang_tiu <= NILAI_MAKS.TIU &&
    form.ambang_tkp >= 0 && form.ambang_tkp <= NILAI_MAKS.TKP &&
    form.ambang_hari_belajar_menit >= 1;

  return (
      <Card>
        <H2>Ambang batas</H2>
        <p className="mb-3 text-sm text-muted">
          Default KepmenPANRB 321/2024 (formasi umum). Perubahan langsung dipakai di semua hasil, termasuk tryout lama.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!valid) return;
            store.saveSettings(form);
            setTersimpan(true);
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-3 gap-3">
            {(
              [
                ["ambang_twk", "TWK", NILAI_MAKS.TWK],
                ["ambang_tiu", "TIU", NILAI_MAKS.TIU],
                ["ambang_tkp", "TKP", NILAI_MAKS.TKP],
              ] as const
            ).map(([k, label, maks]) => (
              <label key={k} className="text-sm">
                <span className="mb-1 block font-medium">
                  {label} <span className="font-normal text-muted">/ {maks}</span>
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={maks}
                  value={form[k]}
                  onChange={(e) => ubah(k, e.target.value)}
                  className="min-h-11 w-full rounded-xl bg-surface-3 px-3 shadow-[inset_0_0_0_1px_var(--line)] tabular"
                />
              </label>
            ))}
          </div>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Ambang hari belajar (menit per hari)</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              value={form.ambang_hari_belajar_menit}
              onChange={(e) => ubah("ambang_hari_belajar_menit", e.target.value)}
              className="min-h-11 w-32 rounded-xl bg-surface-3 px-3 shadow-[inset_0_0_0_1px_var(--line)] tabular"
            />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!valid} className="min-h-11 rounded-full bg-accent px-5 font-bold text-white hover:bg-accent-hover disabled:opacity-40">
              Simpan
            </button>
            <button
              type="button"
              onClick={() => {
                setForm({ ...DEFAULT_SETTINGS, nama_peserta: form.nama_peserta, target_formasi: form.target_formasi, tanggal_ujian: form.tanggal_ujian, target_hari_minggu: form.target_hari_minggu });
                setTersimpan(false);
              }}
              className="text-sm text-muted underline"
            >
              Kembalikan default
            </button>
            {tersimpan && (
              <span className="inline-flex items-center gap-1 text-sm text-success">
                <Check size={15} aria-hidden /> Tersimpan
              </span>
            )}
          </div>
        </form>
      </Card>
  );
}

function KartuSinkron() {
  const s = useSync();
  const [proses, setProses] = useState(false);
  const galatLokal = store.galatSimpan();
  return (
    <Card>
      <H2>Akun & sinkronisasi</H2>
      <p className="text-sm">
        Masuk sebagai <b>{s.email ?? "—"}</b>
      </p>
      <p className="mt-1 text-sm text-muted">
        {s.sedangKirim
          ? "Mengirim perubahan…"
          : s.menunggu > 0
            ? `${s.menunggu} perubahan menunggu dikirim.`
            : "Semua perubahan sudah tersimpan di server."}
        {s.terakhirSinkron && ` Terakhir sinkron ${new Date(s.terakhirSinkron).toLocaleTimeString("id-ID")}.`}
      </p>
      {s.galat && (
        <p role="alert" className="mt-1 text-sm text-danger">
          Gagal sinkron: {s.galat}. Data tetap aman di perangkat ini dan dikirim ulang otomatis.
        </p>
      )}
      {galatLokal && (
        <p role="alert" className="mt-1 text-sm text-danger">
          Penyimpanan perangkat penuh: {galatLokal}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={proses}
          onClick={async () => {
            setProses(true);
            await sinkronkan(true);
            setProses(false);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-4 font-medium disabled:opacity-40"
        >
          <RefreshCw size={16} aria-hidden className={proses ? "animate-spin" : ""} /> Sinkronkan sekarang
        </button>
        <button
          type="button"
          onClick={() => {
            if (s.menunggu === 0 || window.confirm("Masih ada perubahan yang belum terkirim. Tetap keluar?")) void keluar();
          }}
          className="min-h-11 rounded-xl px-4 text-sm text-muted underline"
        >
          Keluar
        </button>
      </div>
    </Card>
  );
}
