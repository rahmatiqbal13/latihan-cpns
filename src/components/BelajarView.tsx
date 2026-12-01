"use client";
// Mode Belajar / Drill / Latihan Kelemahan (PRD §4.1 A–B, §4.3 B, N).
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Clock, X as IconX } from "lucide-react";
import { sarankanPenyebab } from "@/lib/penyebab";
import { jawabanKosong, opsiTampil, pilihOpsi, selesaikan, soalDariItem } from "@/lib/sesi";
import { store, useDb } from "@/lib/store";
import { formatMenitDetik, useStopwatch } from "@/lib/stopwatch";
import type { AttemptAnswer, Keyakinan, PenyebabSalah } from "@/lib/types";
import { Progres, SwapIn } from "@/lib/motion";
import { DaftarOpsi, LaporkanSoal, Pembahasan, PilihPenyebab, TeksSoal } from "./soal";
import { StatusJawaban } from "./ui";

const KEYAKINAN: { id: Keyakinan; label: string }[] = [
  { id: "yakin", label: "Yakin" },
  { id: "ragu", label: "Ragu" },
  { id: "menebak", label: "Menebak" },
];

/** Jawaban dianggap tuntas bila benar, atau salah dan penyebabnya sudah dipilih. */
const tuntas = (a?: AttemptAnswer) => !!a && (a.benar || a.penyebab_salah != null);

export function BelajarView() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const db = useDb();
  const attempt = db.attempts.find((a) => a.id === id);
  const jawaban = useMemo(() => {
    const m = new Map<number, AttemptAnswer>();
    for (const a of db.answers) if (a.attempt_id === id) m.set(a.nomor, a);
    return m;
  }, [db.answers, id]);

  const [idx, setIdx] = useState(() => {
    const n = attempt?.items.length ?? 0;
    for (let i = 0; i < n; i++) if (!tuntas(jawaban.get(i))) return i;
    return Math.max(0, n - 1);
  });
  const [dipilih, setDipilih] = useState<string | null>(null);

  useEffect(() => {
    if (attempt?.status === "selesai") router.replace(`/hasil/${attempt.id}`);
  }, [attempt?.status, attempt?.id, router]);

  const ans = jawaban.get(idx);
  const terjawab = !!ans;
  const detik = useStopwatch(`${id}:${idx}`, !terjawab);

  if (!attempt) return <TidakDitemukan />;
  const q = soalDariItem(attempt.items[idx]);
  if (!q) return <TidakDitemukan />;
  const total = attempt.items.length;
  const opsi = opsiTampil(q, attempt.urutan_opsi[idx]);
  const pilihanAktif = ans?.opsi_dipilih_id ?? dipilih;

  function jawab(k: Keyakinan) {
    if (!attempt || !q || !dipilih) return;
    const now = new Date().toISOString();
    const opsiDipilih = q.opsi.find((o) => o.id === dipilih);
    const saran = sarankanPenyebab(q.subtes, opsiDipilih?.pengecoh_id);
    const base = pilihOpsi(jawabanKosong(attempt, idx), q, dipilih);
    store.addAnswer({
      ...base,
      keyakinan: k,
      waktu_detik: detik(),
      jumlah_kunjungan: 1,
      pertama_dibuka_at: now,
      dijawab_at: now,
      // PRD §4.3 N / §4.6: pengecoh bernama → "Terjebak pengecoh" langsung terpilih sebagai saran, bisa diganti.
      penyebab_disarankan: base.benar ? null : saran,
      penyebab_salah: base.benar ? null : saran,
    });
  }

  function pilihPenyebab(p: PenyebabSalah) {
    if (ans) store.addAnswer({ ...ans, penyebab_salah: p });
  }

  function lanjut() {
    if (!attempt) return;
    const sisa = attempt.items.findIndex((_, i) => i > idx && !tuntas(jawaban.get(i)));
    const belum = sisa >= 0 ? sisa : attempt.items.findIndex((_, i) => !tuntas(jawaban.get(i)));
    if (belum < 0) {
      selesaikan(attempt.id);
      router.push(`/hasil/${attempt.id}`);
      return;
    }
    setIdx(belum);
    setDipilih(null);
    window.scrollTo({ top: 0 });
  }

  const selesaiCount = [...jawaban.values()].filter(tuntas).length;
  const waktuTampil = terjawab ? ans!.waktu_detik : detik();

  return (
    <div className="mx-auto max-w-3xl pb-24">
      {/* Header sesi */}
      <div className="sticky top-0 z-10 -mx-4 mb-6 border-b border-line bg-background/90 px-4 py-3 backdrop-blur-md md:-mx-10 md:px-10">
        <div className="flex items-center justify-between gap-3">
          <Link href="/paket" className="inline-flex min-h-10 items-center gap-1 text-sm text-muted hover:text-foreground">
            <IconX size={16} aria-hidden /> Keluar
          </Link>
          <p className="truncate text-sm font-medium">{attempt.judul}</p>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 font-mono text-[13px] tabular text-muted ring-1 ring-inset ring-line" aria-label="Waktu soal ini">
            <Clock size={13} aria-hidden /> {formatMenitDetik(waktuTampil)}
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-3">
          <Progres nilai={selesaiCount / total} className="flex-1" label="Progres sesi" />
          <span className="font-mono text-xs text-muted tabular">
            {selesaiCount}/{total}
          </span>
        </div>
      </div>

      <SwapIn k={idx} className="space-y-6">
        <TeksSoal q={q} nomor={idx + 1} total={total} />
        <DaftarOpsi
          q={q}
          opsi={opsi}
          dipilih={pilihanAktif}
          onPilih={terjawab ? undefined : setDipilih}
          reveal={terjawab}
          disabled={terjawab}
        />

        {!terjawab && dipilih && (
          <div>
            <p className="mb-2.5 text-[15px] font-semibold">Seberapa yakin?</p>
            <div className="grid grid-cols-3 gap-2">
              {KEYAKINAN.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => jawab(k.id)}
                  className="min-h-12 rounded-full bg-surface font-medium ring-1 ring-line-strong hover:text-accent hover:ring-accent/50"
                >
                  {k.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">Pembahasan terbuka setelah Anda memilih tingkat keyakinan.</p>
          </div>
        )}

        {terjawab && ans && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface px-4 py-3.5 shadow-card ring-1 ring-line/70">
              {q.subtes === "TKP" ? (
                <span className={`font-semibold ${ans.skor === 5 ? "text-success" : "text-warn"}`}>
                  Skor {ans.skor} dari 5
                </span>
              ) : (
                <StatusJawaban benar={ans.benar} />
              )}
              <span
                className={`text-sm tabular ${ans.waktu_detik > ans.waktu_target_detik ? "text-warn" : "text-muted"}`}
              >
                Anda {ans.waktu_detik} detik, target {ans.waktu_target_detik} detik
              </span>
            </div>
            <Pembahasan q={q} opsi={opsi} />
            {!ans.benar && (
              <PilihPenyebab
                q={q}
                nilai={ans.penyebab_salah}
                disarankan={ans.penyebab_disarankan}
                onPilih={pilihPenyebab}
              />
            )}
            <LaporkanSoal q={q} />
          </>
        )}
      </SwapIn>

      {terjawab && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/90 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          <div className="mx-auto max-w-3xl">
            <button
              type="button"
              onClick={lanjut}
              disabled={!tuntas(ans)}
              className="min-h-12 w-full rounded-full bg-accent font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              {selesaiCount >= total ? "Lihat ringkasan sesi" : "Soal berikutnya"}
            </button>
            {!tuntas(ans) && <p className="mt-1 text-center text-xs text-muted">Pilih penyebab salah dulu.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function TidakDitemukan() {
  return (
    <div className="space-y-3">
      <p>Sesi tidak ditemukan di perangkat ini.</p>
      <Link href="/paket" className="text-accent underline">
        Kembali ke daftar paket
      </Link>
    </div>
  );
}
