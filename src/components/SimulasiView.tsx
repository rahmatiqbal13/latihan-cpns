"use client";
// Mode Simulasi (PRD §4.1 C, §4.3 C, §6.3).
// - Sisa waktu dihitung dari batas_waktu_at (bukan timer browser) → tahan refresh.
// - Waktu per soal kumulatif, hanya saat soal tampil & tab aktif; panel nomor penuh tidak dihitung.
// - Jawaban disimpan setiap berubah; waktu disimpan berkala (≤ 2 detik) dan saat tab ditinggal.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, Flag, Grid3x3, X } from "lucide-react";
import { opsiTampil, pilihOpsi, selesaikan, soalDariItem, URUTAN_SUBTES } from "@/lib/sesi";
import { store } from "@/lib/store";
import { formatMenitDetik } from "@/lib/stopwatch";
import type { AttemptAnswer } from "@/lib/types";
import { SwapIn } from "@/lib/motion";
import { DaftarOpsi, TeksSoal } from "./soal";

const HURUF = ["a", "b", "c", "d", "e"];

export function SimulasiView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [attempt] = useState(() => store.attempt(id));
  const [ans, setAns] = useState<AttemptAnswer[]>(() =>
    store.answersOf(id).sort((a, b) => a.nomor - b.nomor),
  );
  const [idx, setIdx] = useState(() => {
    // Lanjutkan dari soal pertama yang belum dijawab.
    const i = store
      .answersOf(id)
      .sort((a, b) => a.nomor - b.nomor)
      .findIndex((a) => a.opsi_dipilih_id == null);
    return Math.max(0, i);
  });
  const [panelPenuh, setPanelPenuh] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [tutupPeringatan, setTutupPeringatan] = useState<string | null>(null);

  const selesaiRef = useRef(attempt?.status === "selesai");
  const ms = useRef(new Map<number, number>());
  const since = useRef<number | null>(null);
  const terakhirDikunjungi = useRef<number | null>(null);

  const batas = attempt?.batas_waktu_at ? new Date(attempt.batas_waktu_at).getTime() : 0;
  const sisaMs = batas - now;

  // Inisialisasi waktu tersimpan (saat lanjut setelah refresh).
  useEffect(() => {
    for (const a of store.answersOf(id)) ms.current.set(a.nomor, a.waktu_detik * 1000);
  }, [id]);

  useEffect(() => {
    if (attempt?.status === "selesai") router.replace(`/hasil/${id}`);
  }, [attempt?.status, id, router]);

  const idxRef = useRef(idx);
  useEffect(() => {
    idxRef.current = idx;
  }, [idx]);

  /** Gabungkan waktu dari ref ke state (memicu simpan). */
  const flush = useCallback(() => {
    setAns((prev) =>
      prev.map((a) => {
        let m = ms.current.get(a.nomor) ?? 0;
        if (a.nomor === idxRef.current && since.current != null) m += Date.now() - since.current;
        const detik = Math.round(m / 100) / 10;
        return Math.abs(detik - a.waktu_detik) >= 0.1 ? { ...a, waktu_detik: detik } : a;
      }),
    );
  }, []);

  // Simpan setiap perubahan jawaban.
  useEffect(() => {
    if (!selesaiRef.current) store.upsertAnswers(ans);
  }, [ans]);

  // Hitung kunjungan saat soal berganti.
  useEffect(() => {
    if (terakhirDikunjungi.current === idx || selesaiRef.current) return;
    terakhirDikunjungi.current = idx;
    const t = new Date().toISOString();
    setAns((prev) =>
      prev.map((a) =>
        a.nomor === idx
          ? { ...a, jumlah_kunjungan: a.jumlah_kunjungan + 1, pertama_dibuka_at: a.pertama_dibuka_at ?? t }
          : a,
      ),
    );
  }, [idx]);

  // Akumulasi waktu soal yang sedang tampil.
  useEffect(() => {
    if (panelPenuh || selesaiRef.current) return;
    const i = idx;
    const mulai = () => {
      if (since.current == null && document.visibilityState === "visible") since.current = Date.now();
    };
    const henti = () => {
      if (since.current != null) {
        ms.current.set(i, (ms.current.get(i) ?? 0) + Date.now() - since.current);
        since.current = null;
      }
    };
    mulai();
    const onVis = () => {
      if (document.visibilityState === "visible") mulai();
      else {
        henti();
        flush();
      }
    };
    const onHide = () => {
      henti();
      // Simpan sinkron: pagehide tidak menunggu render berikutnya.
      const cur = store.answersOf(id).map((a) => ({
        ...a,
        waktu_detik: Math.round((ms.current.get(a.nomor) ?? a.waktu_detik * 1000) / 100) / 10,
      }));
      if (!selesaiRef.current) store.upsertAnswers(cur);
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", onHide);
    return () => {
      henti();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", onHide);
      flush();
    };
  }, [idx, panelPenuh, flush, id]);

  // Detak timer + simpan waktu berkala.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    const f = setInterval(flush, 2000);
    return () => {
      clearInterval(t);
      clearInterval(f);
    };
  }, [flush]);

  const akhiri = useCallback(() => {
    if (selesaiRef.current) return;
    // Tutup waktu soal aktif lalu simpan final secara sinkron.
    if (since.current != null) {
      const i = idxRef.current;
      ms.current.set(i, (ms.current.get(i) ?? 0) + Date.now() - since.current);
      since.current = null;
    }
    selesaiRef.current = true;
    const final = ans.map((a) => ({
      ...a,
      waktu_detik: Math.round((ms.current.get(a.nomor) ?? a.waktu_detik * 1000) / 100) / 10,
    }));
    store.upsertAnswers(final);
    selesaikan(id);
    router.replace(`/hasil/${id}`);
  }, [ans, id, router]);

  // Waktu habis → kumpulkan otomatis.
  useEffect(() => {
    if (attempt && batas && sisaMs <= 0) akhiri();
  }, [attempt, batas, sisaMs, akhiri]);

  const soal = useMemo(() => attempt?.items.map(soalDariItem) ?? [], [attempt]);

  const ubah = useCallback(
    (patch: (a: AttemptAnswer) => AttemptAnswer) =>
      setAns((prev) => prev.map((a) => (a.nomor === idxRef.current ? patch(a) : a))),
    [],
  );

  // Pintasan keyboard (laptop): A–E pilih, ←/→ pindah soal.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (konfirmasi || panelPenuh || e.metaKey || e.ctrlKey || e.altKey) return;
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      const q = soal[idxRef.current];
      if (!q || !attempt) return;
      const k = e.key.toLowerCase();
      const pos = HURUF.indexOf(k);
      if (pos >= 0) {
        const o = opsiTampil(q, attempt.urutan_opsi[idxRef.current])[pos];
        if (o) ubah((a) => pilihOpsi(a, q, o.id));
      } else if (k === "r") ubah((a) => ({ ...a, ditandai_ragu: !a.ditandai_ragu }));
      else if (e.key === "ArrowRight") setIdx((i) => Math.min(soal.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [soal, attempt, ubah, konfirmasi, panelPenuh]);

  if (!attempt) {
    return (
      <div className="space-y-3 p-6">
        <p>Sesi simulasi tidak ditemukan di perangkat ini.</p>
        <Link href="/paket" className="text-accent underline">
          Kembali ke daftar paket
        </Link>
      </div>
    );
  }

  const q = soal[idx];
  const a = ans[idx];
  if (!q || !a) return null;
  const opsi = opsiTampil(q, attempt.urutan_opsi[idx]);
  const kosong = ans.filter((x) => x.opsi_dipilih_id == null).length;
  const ragu = ans.filter((x) => x.ditandai_ragu).length;

  const peringatan = sisaMs <= 60_000 ? "1 menit" : sisaMs <= 600_000 ? "10 menit" : null;
  const kritis = sisaMs <= 600_000;

  function keluar() {
    if (window.confirm("Keluar dari simulasi? Jawaban tersimpan, tapi waktu tetap berjalan.")) router.push("/paket");
  }

  const panel = (
    <PanelNomor
      ans={ans}
      subtes={soal.map((s) => s?.subtes ?? "TWK")}
      aktif={idx}
      onPilih={(i) => {
        setIdx(i);
        setPanelPenuh(false);
      }}
    />
  );

  const dijawab = soal.length - kosong;
  const raguTerjawab = ans.filter((x) => x.ditandai_ragu && x.opsi_dipilih_id != null).length;
  const sisaTeks = formatMenitDetik(Math.ceil(Math.max(0, sisaMs) / 1000));
  const pct = (n: number) => `${(n / Math.max(1, soal.length)) * 100}%`;
  const subtesAktif = [...new Set(soal.map((x) => x?.subtes).filter(Boolean))].join(" · ");

  const ringkasan = (
    <>
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-[15px] font-bold">Progres lembar soal</span>
        <span className="text-[14px] font-bold text-accent tabular">
          {dijawab}/{soal.length}
        </span>
      </div>
      <div className="mb-3.5 flex h-2 overflow-hidden rounded-full bg-[#eef1f7]">
        <div className="bg-success-fill transition-[width] duration-300" style={{ width: pct(dijawab - raguTerjawab) }} />
        <div className="bg-warn-fill transition-[width] duration-300" style={{ width: pct(ragu) }} />
      </div>
      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="rounded-[14px] bg-success-soft p-2.5 text-center">
          <p className="text-xs font-semibold text-success">Selesai</p>
          <p className="mt-0.5 text-[22px] font-extrabold tabular">{dijawab - raguTerjawab}</p>
        </div>
        <div className="rounded-[14px] bg-warn-soft p-2.5 text-center">
          <p className="text-xs font-semibold text-warn">Ragu</p>
          <p className="mt-0.5 text-[22px] font-extrabold tabular">{ragu}</p>
        </div>
        <div className="rounded-[14px] bg-surface-2 p-2.5 text-center">
          <p className="text-xs font-semibold text-muted">Belum</p>
          <p className="mt-0.5 text-[22px] font-extrabold tabular">{kosong}</p>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-[100dvh] bg-background">
      {/* Header: timer selalu terlihat */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-[14px]">
        <div className="mx-auto flex max-w-[1240px] items-center gap-2.5 px-3 py-2.5 md:gap-3.5 md:px-7">
          <button
            type="button"
            onClick={keluar}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#eef1f7] px-3 text-sm hover:bg-line"
          >
            <X size={15} strokeWidth={2.2} aria-hidden /> Keluar
          </button>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[15px] font-bold">{attempt.judul}</span>
            <span className="truncate text-xs text-muted">
              <b className="text-accent">{soal.length} butir</b> · {subtesAktif} · TWK/TIU benar +5
            </span>
          </div>
          <span className="hidden items-center gap-1.5 whitespace-nowrap rounded-full bg-success-soft px-3 py-1.5 text-[12.5px] font-semibold text-success md:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-success-fill" aria-hidden />
            Tersimpan otomatis
          </span>
          <span
            role="timer"
            aria-label="Sisa waktu"
            className={`flex flex-col items-end rounded-[14px] px-3.5 py-1.5 md:px-4 ${
              kritis ? "bg-danger-soft shadow-[inset_0_0_0_1px_#f8cfc4]" : "bg-surface-2 shadow-[inset_0_0_0_1px_var(--line)]"
            }`}
          >
            <span className={`text-[10.5px] font-bold tracking-[0.08em] uppercase ${kritis ? "text-danger" : "text-muted"}`}>Sisa waktu</span>
            <span className={`font-mono text-[20px] leading-[1.05] font-semibold tabular md:text-[22px] ${kritis ? "denyut text-danger" : ""}`}>
              {sisaTeks}
            </span>
          </span>
        </div>
        <div className="h-[3px] bg-[#eef1f7]" aria-hidden>
          <div className="h-[3px] bg-accent transition-[width] duration-300" style={{ width: pct(dijawab) }} />
        </div>
        {peringatan && tutupPeringatan !== peringatan && (
          <div role="alert" className="flex items-center justify-between gap-2 border-t border-danger/20 bg-danger-soft px-4 py-2 text-sm text-danger">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle size={15} aria-hidden /> Sisa waktu kurang dari {peringatan}.
              {kosong > 0 && ` ${kosong} soal belum dijawab.`}
            </span>
            <button type="button" onClick={() => setTutupPeringatan(peringatan)} className="min-h-9 px-2 font-medium underline underline-offset-2">
              Tutup
            </button>
          </div>
        )}
      </header>

      <div className="mx-auto flex max-w-[1240px] gap-5 px-3 py-4 md:px-7 md:py-6">
        <main className="flex min-w-0 flex-1 flex-col gap-3.5 pb-28 lg:pb-6">
          <section className="relative rounded-[26px] bg-surface py-5 pr-4 pl-9 shadow-[0_0_0_1px_var(--line),0_20px_40px_-28px_rgb(11_21_51/0.25)] md:py-7 md:pr-8 md:pl-12">
            <div className="jilid pointer-events-none absolute top-[26px] bottom-[26px] left-[18px] w-1.5 text-foreground/75" aria-hidden />
            <SwapIn k={idx} className="space-y-6">
              <TeksSoal q={q} nomor={idx + 1} total={soal.length} />
              <DaftarOpsi q={q} opsi={opsi} dipilih={a.opsi_dipilih_id} onPilih={(o) => ubah((x) => pilihOpsi(x, q, o))} />
            </SwapIn>
          </section>

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:static lg:rounded-[22px] lg:border-0 lg:bg-surface lg:p-3 lg:shadow-card">
            <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => setIdx(idx - 1)}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-[14px] bg-[#eef1f7] px-3.5 text-[14.5px] font-semibold disabled:opacity-40"
              >
                <ChevronLeft size={16} strokeWidth={2.2} aria-hidden /> <span className="hidden sm:inline">Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={a.opsi_dipilih_id == null}
                onClick={() => ubah((x) => pilihOpsi(x, q, null))}
                className="hidden min-h-[46px] rounded-[14px] px-3 text-sm text-muted hover:text-foreground disabled:opacity-40 sm:inline-flex sm:items-center"
              >
                Bersihkan pilihan
              </button>
              <span className="flex-1" />
              <button
                type="button"
                aria-pressed={a.ditandai_ragu}
                onClick={() => ubah((x) => ({ ...x, ditandai_ragu: !x.ditandai_ragu }))}
                className={`inline-flex min-h-[46px] items-center gap-2 rounded-[14px] px-3.5 text-[14.5px] font-semibold ${
                  a.ditandai_ragu ? "bg-warn-soft text-warn shadow-[inset_0_0_0_2px_var(--warn-fill)]" : "bg-surface text-ink-2 shadow-[inset_0_0_0_1px_var(--line)]"
                }`}
              >
                <Flag size={15} fill={a.ditandai_ragu ? "var(--warn-fill)" : "none"} aria-hidden /> Ragu-ragu
              </button>
              <button
                type="button"
                onClick={() => (idx < soal.length - 1 ? setIdx(idx + 1) : setKonfirmasi(true))}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-[14px] bg-accent px-4 text-[15px] font-bold text-white shadow-[0_10px_20px_-10px_rgb(36_80_230/0.8)] hover:bg-accent-hover md:px-5"
              >
                {idx < soal.length - 1 ? (
                  <>
                    <span className="hidden sm:inline">Simpan &amp; lanjut</span>
                    <span className="sm:hidden">Lanjut</span>
                  </>
                ) : (
                  "Selesai"
                )}
                <ChevronRight size={16} strokeWidth={2.2} aria-hidden />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPanelPenuh(true)}
              className="mt-1 inline-flex min-h-10 w-full items-center justify-center gap-1.5 text-sm text-muted lg:hidden"
            >
              <Grid3x3 size={15} aria-hidden /> Lembar soal ({dijawab}/{soal.length} dijawab)
            </button>
          </div>
          <div className="hidden flex-wrap items-center gap-3.5 px-1.5 text-[12.5px] text-muted lg:flex">
            <span className="font-semibold text-ink-2">Pintasan</span>
            <Kbd k="A–E">pilih opsi</Kbd>
            <Kbd k="R">ragu-ragu</Kbd>
            <Kbd k="← →">ganti soal</Kbd>
          </div>
        </main>

        <aside className="hidden w-[340px] shrink-0 lg:block">
          <div className="sticky top-24 flex flex-col gap-3.5">
            <section className="max-h-[calc(100dvh-15rem)] overflow-y-auto rounded-[24px] bg-surface p-5 shadow-card">
              {ringkasan}
              {panel}
            </section>
            <section className="flex flex-col gap-3 rounded-[24px] bg-surface p-5 shadow-card">
              {kosong > 0 && (
                <p className="flex items-center gap-2 text-[13.5px] font-semibold text-warn">
                  <AlertTriangle size={16} aria-hidden /> Masih ada {kosong} butir belum terisi.
                </p>
              )}
              <button
                type="button"
                onClick={() => setKonfirmasi(true)}
                className="min-h-[50px] rounded-[14px] bg-foreground text-[15px] font-bold text-white hover:bg-[#1b2650]"
              >
                Kirim &amp; selesaikan ujian
              </button>
            </section>
          </div>
        </aside>
      </div>

      {panelPenuh && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" role="dialog" aria-label="Lembar soal">
          <div className="mb-4 flex items-center justify-between">
            <p className="text-[17px] font-bold">Lembar soal</p>
            <button type="button" onClick={() => setPanelPenuh(false)} className="min-h-10 rounded-full bg-[#eef1f7] px-4 text-sm font-semibold">
              Tutup
            </button>
          </div>
          {ringkasan}
          {panel}
          <button
            type="button"
            onClick={() => {
              setPanelPenuh(false);
              setKonfirmasi(true);
            }}
            className="mt-5 min-h-[50px] w-full rounded-[14px] bg-foreground font-bold text-white"
          >
            Kirim &amp; selesaikan ujian
          </button>
        </div>
      )}

      {konfirmasi && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-4 backdrop-blur-[4px]" role="dialog" aria-modal="true" aria-label="Selesaikan ujian">
          <div className="flex w-full max-w-[400px] flex-col gap-4 rounded-[28px] bg-surface p-6 shadow-[0_30px_60px_-20px_rgb(11_21_51/0.5)]">
            <p className="text-[21px] font-bold tracking-[-0.02em]">Selesaikan ujian?</p>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-surface-2 p-3 text-center">
                <p className="text-[24px] font-extrabold tabular">{kosong}</p>
                <p className="text-xs text-muted">kosong</p>
              </div>
              <div className="rounded-2xl bg-warn-soft p-3 text-center">
                <p className="text-[24px] font-extrabold tabular">{ragu}</p>
                <p className="text-xs text-warn">ragu</p>
              </div>
              <div className="rounded-2xl bg-accent-soft p-3 text-center">
                <p className="font-mono text-[18px] leading-[1.6] font-semibold tabular">{sisaTeks}</p>
                <p className="text-xs text-accent-hover">sisa</p>
              </div>
            </div>
            <p className="text-sm text-muted">Setelah selesai, jawaban terkunci dan pembahasan terbuka.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setKonfirmasi(false)} className="min-h-[50px] rounded-[14px] bg-[#eef1f7] font-semibold">
                Kembali
              </button>
              <button type="button" onClick={akhiri} className="min-h-[50px] rounded-[14px] bg-accent font-bold text-white hover:bg-accent-hover">
                Ya, selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Kbd({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <kbd className="rounded-md bg-surface px-[7px] py-0.5 font-mono text-[11.5px] shadow-[0_0_0_1px_var(--line-strong)]">{k}</kbd>
      {children}
    </span>
  );
}

function PanelNomor({
  ans,
  subtes,
  aktif,
  onPilih,
}: {
  ans: AttemptAnswer[];
  subtes: string[];
  aktif: number;
  onPilih: (i: number) => void;
}) {
  const kelompok = URUTAN_SUBTES.map((s) => ({ s, idx: subtes.flatMap((x, i) => (x === s ? [i] : [])) })).filter(
    (k) => k.idx.length,
  );
  return (
    <div className="space-y-4">
      {kelompok.map(({ s, idx }) => (
        <div key={s}>
          {kelompok.length > 1 && (
            <p className="mb-2 flex justify-between text-[13px] font-bold">
              {s}{" "}
              <span className="font-normal text-muted tabular">
                {idx.filter((i) => ans[i]?.opsi_dipilih_id != null).length}/{idx.length}
              </span>
            </p>
          )}
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-5">
            {idx.map((i) => {
              const a = ans[i];
              const dijawab = a?.opsi_dipilih_id != null;
              const ragu = a?.ditandai_ragu;
              const label = `Soal ${i + 1}: ${ragu ? "ditandai ragu" : dijawab ? "dijawab" : "belum dijawab"}`;
              return (
                <button
                  key={i}
                  type="button"
                  aria-label={label}
                  aria-current={i === aktif ? "true" : undefined}
                  onClick={() => onPilih(i)}
                  className={`flex h-11 items-center justify-center rounded-xl text-[14px] font-bold tabular transition-[background-color,box-shadow] duration-200 ${
                    ragu
                      ? "bg-warn-fill text-white"
                      : dijawab
                        ? "bg-success-fill text-white"
                        : "bg-surface text-ink-2 shadow-[inset_0_0_0_1px_var(--line-strong)]"
                  } ${i === aktif ? "!shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--accent)]" : ""}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-3 text-xs text-muted">
        <li className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded bg-success-fill" />
          Dijawab
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded bg-warn-fill" />
          Ragu
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded shadow-[inset_0_0_0_1px_var(--line-strong)]" /> Belum
        </li>
      </ul>
    </div>
  );
}
