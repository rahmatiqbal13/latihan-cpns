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
      } else if (e.key === "ArrowRight") setIdx((i) => Math.min(soal.length - 1, i + 1));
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

  return (
    <div className="min-h-[100dvh] bg-background">
      {/* Header: timer selalu terlihat */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <button type="button" onClick={keluar} className="inline-flex min-h-10 items-center gap-1 text-sm text-muted hover:text-foreground">
            <X size={16} aria-hidden /> Keluar
          </button>
          <p className="hidden truncate text-sm font-medium sm:block">{attempt.judul}</p>
          <div className="flex items-center gap-2">
            <span
              role="timer"
              aria-label="Sisa waktu"
              className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[17px] font-semibold tabular ring-1 ring-inset ${
                kritis ? "bg-danger-soft text-danger ring-danger/30" : "bg-surface-2 ring-line"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${kritis ? "animate-pulse bg-danger" : "bg-success"}`}
                aria-hidden
              />
              {formatMenitDetik(Math.ceil(Math.max(0, sisaMs) / 1000))}
            </span>
            <button
              type="button"
              onClick={() => setKonfirmasi(true)}
              className="min-h-10 rounded-xl bg-accent px-3.5 text-sm font-medium text-white hover:bg-accent-hover"
            >
              Selesai ujian
            </button>
          </div>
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

      <div className="mx-auto flex max-w-6xl gap-6 px-4 py-5 md:py-8">
        <main className="min-w-0 flex-1 pb-24 lg:pb-6">
          <SwapIn k={idx} className="space-y-6 rounded-2xl bg-surface p-5 shadow-card ring-1 ring-line/70 md:p-8">
            <TeksSoal q={q} nomor={idx + 1} total={soal.length} />
            <DaftarOpsi q={q} opsi={opsi} dipilih={a.opsi_dipilih_id} onPilih={(o) => ubah((x) => pilihOpsi(x, q, o))} />
          </SwapIn>
          <p className="mt-3 hidden text-xs text-muted lg:block">
            Pintasan: <kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-mono ring-1 ring-line">A</kbd>–<kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-mono ring-1 ring-line">E</kbd> pilih jawaban,{" "}
            <kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-mono ring-1 ring-line">←</kbd> <kbd className="rounded bg-surface-2 px-1.5 py-0.5 font-mono ring-1 ring-line">→</kbd> pindah soal
          </p>

          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/90 px-4 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:static lg:mt-5 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="mx-auto grid max-w-6xl grid-cols-4 gap-2 lg:flex">
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => setIdx(idx - 1)}
                className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-surface px-3 text-sm ring-1 ring-line-strong hover:bg-surface-2 disabled:opacity-40"
              >
                <ChevronLeft size={16} aria-hidden /> <span className="hidden sm:inline">Sebelumnya</span>
              </button>
              <button
                type="button"
                aria-pressed={a.ditandai_ragu}
                onClick={() => ubah((x) => ({ ...x, ditandai_ragu: !x.ditandai_ragu }))}
                className={`inline-flex min-h-11 items-center justify-center gap-1 rounded-xl px-3 text-sm ${
                  a.ditandai_ragu ? "bg-warn-soft font-medium text-warn ring-2 ring-warn/50" : "bg-surface ring-1 ring-line-strong hover:bg-surface-2"
                }`}
              >
                <Flag size={15} aria-hidden /> Ragu
              </button>
              <button
                type="button"
                disabled={a.opsi_dipilih_id == null}
                onClick={() => ubah((x) => pilihOpsi(x, q, null))}
                className="min-h-11 rounded-xl bg-surface px-3 text-sm ring-1 ring-line-strong hover:bg-surface-2 disabled:opacity-40"
              >
                Kosongkan
              </button>
              {idx < soal.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setIdx(idx + 1)}
                  className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover lg:ml-auto"
                >
                  <span className="hidden sm:inline">Berikutnya</span> <ChevronRight size={16} aria-hidden />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setKonfirmasi(true)}
                  className="min-h-11 rounded-xl bg-accent px-4 text-sm font-medium text-white hover:bg-accent-hover lg:ml-auto"
                >
                  Selesai
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPanelPenuh(true)}
              className="mt-1 inline-flex min-h-10 w-full items-center justify-center gap-1.5 text-sm text-muted lg:hidden"
            >
              <Grid3x3 size={15} aria-hidden /> Daftar soal ({soal.length - kosong}/{soal.length} dijawab)
            </button>
          </div>
        </main>

        <aside className="hidden w-80 shrink-0 lg:block">
          <div className="sticky top-24 rounded-2xl bg-surface p-5 shadow-card ring-1 ring-line/70">{panel}</div>
        </aside>
      </div>

      {panelPenuh && (
        <div className="fixed inset-0 z-40 overflow-y-auto bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" role="dialog" aria-label="Daftar soal">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-semibold">Daftar soal</p>
            <button type="button" onClick={() => setPanelPenuh(false)} className="min-h-10 rounded-xl px-4 text-sm ring-1 ring-line-strong">
              Tutup
            </button>
          </div>
          {panel}
        </div>
      )}

      {konfirmasi && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-4 backdrop-blur-[2px] sm:items-center" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm space-y-4 rounded-3xl bg-surface p-6 shadow-raise">
            <p className="text-lg font-semibold">Selesaikan ujian?</p>
            <ul className="divide-y divide-line rounded-2xl bg-surface-2/60 px-4 text-[15px] ring-1 ring-line/70 [&>li]:flex [&>li]:justify-between [&>li]:py-2.5">
              <li>
                <span className="text-muted">Belum dijawab</span>
                <b className="font-mono tabular">{kosong} soal</b>
              </li>
              <li>
                <span className="text-muted">Ditandai ragu</span>
                <b className="font-mono tabular">{ragu} soal</b>
              </li>
              <li>
                <span className="text-muted">Sisa waktu</span>
                <b className="font-mono tabular">{formatMenitDetik(Math.ceil(Math.max(0, sisaMs) / 1000))}</b>
              </li>
            </ul>
            <p className="text-sm text-muted">Setelah selesai, jawaban tidak bisa diubah dan pembahasan terbuka.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setKonfirmasi(false)} className="min-h-11 rounded-xl ring-1 ring-line-strong hover:bg-surface-2">
                Kembali
              </button>
              <button type="button" onClick={akhiri} className="min-h-11 rounded-xl bg-accent font-medium text-white hover:bg-accent-hover">
                Ya, selesai
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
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
          <p className="mb-2.5 flex justify-between text-[13px] font-semibold">
            {s} <span className="font-mono font-normal text-muted tabular">({idx.filter((i) => ans[i]?.opsi_dipilih_id != null).length}/{idx.length})</span>
          </p>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-6">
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
                  className={`relative flex h-10 items-center justify-center rounded-full font-mono text-[13px] tabular ${
                    ragu
                      ? "bg-warn-soft font-semibold text-warn ring-[1.5px] ring-warn/60"
                      : dijawab
                        ? "bg-accent font-semibold text-white"
                        : "bg-surface ring-1 ring-line-strong hover:ring-foreground/40"
                  } ${i === aktif ? "outline-2 outline-offset-2 outline-foreground" : ""}`}
                >
                  {i + 1}
                  {ragu ? (
                    <Flag size={9} className="absolute -top-0.5 -right-0.5 rounded-full bg-surface p-[1px] text-warn" aria-hidden />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-line pt-3 text-xs text-muted">
        <li className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded-full bg-accent" />
          Dijawab
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded-full bg-warn-soft ring-[1.5px] ring-warn/60" />
          Ditandai ragu
        </li>
        <li className="flex items-center gap-2">
          <span className="inline-block h-3.5 w-3.5 rounded-full ring-1 ring-line-strong" /> Belum dijawab
        </li>
      </ul>
    </div>
  );
}
