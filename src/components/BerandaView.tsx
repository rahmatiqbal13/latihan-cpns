"use client";
// Beranda v2: hero sapaan + sesi berjalan + hitung mundur ujian → standar kelulusan tryout terakhir
// → tren skor & radar kelemahan → target hari belajar minggu ini (PRD §5).
import Link from "next/link";
import { ArrowRight, Check, Clock } from "lucide-react";
import { PAKET, SOAL, namaModel, MODEL_BY_ID } from "@/lib/content";
import {
  hariBelajar,
  kurikulumTuntas,
  ringkas,
  sisaHariUjian,
  streakHari,
  tanggalJakarta,
  tanggalMingguIni,
} from "@/lib/progres";
import { isTryout, jawabanTerhitung, pathSesi, sesiBerjalanTerakhir, skorAttempt } from "@/lib/sesi";
import { store, useDb } from "@/lib/store";
import { formatMenitDetik } from "@/lib/stopwatch";
import { Hitung } from "@/lib/motion";
import { useEffect, useState } from "react";
import { MulaiDrill, MulaiPaket } from "./mulai";
import { AkurasiSubtes, modelTerlemah, TrenTryout } from "./rapor";
import { Card, WARNA_SUBTES } from "./ui";

const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const FOKUS_SUBTES: Record<string, string> = { TWK: "Pilar Negara", TIU: "Silogisme & deret", TKP: "Pelayanan publik" };

const tanggalPendek = (iso: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const tanggalUjianPanjang = (ymd: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

/** Detak 1 detik untuk timer sesi berjalan di hero. */
function useSekarang(aktif: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!aktif) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [aktif]);
  return now;
}

export function BerandaView() {
  const db = useDb();
  const s = db.settings;
  const answers = jawabanTerhitung(db.attempts, db.answers);
  const berjalan = sesiBerjalanTerakhir(db.attempts);
  const now = useSekarang(!!berjalan?.batas_waktu_at);

  const semuaHari = hariBelajar(answers, s.ambang_hari_belajar_menit);
  const mingguList = tanggalMingguIni();
  const minggu = new Set(mingguList);
  const hari = new Set([...semuaHari].filter((t) => minggu.has(t)));
  const streak = streakHari(semuaHari);
  const target = s.target_hari_minggu || 4;
  const rMinggu = ringkas(answers.filter((a) => a.dijawab_at && minggu.has(tanggalJakarta(a.dijawab_at))));

  const sisa = sisaHariUjian(s.tanggal_ujian);
  const tuntas = kurikulumTuntas(answers, SOAL.map((q) => q.id));

  const tryouts = db.attempts
    .filter((a) => a.status === "selesai" && isTryout(a))
    .sort((a, b) => (a.selesai_at ?? "").localeCompare(b.selesai_at ?? ""));
  const skorList = tryouts.map((a) => skorAttempt(store.answersOf(a.id), s));
  const terakhir = tryouts.at(-1);
  const skor = skorList.at(-1);
  const skorLalu = skorList.at(-2);
  const ambangTotal = s.ambang_twk + s.ambang_tiu + s.ambang_tkp;
  const tryoutPertama = PAKET.find((p) => p.jenis === "tryout");
  const pertama = PAKET.find((p) => p.jenis === "latihan");
  const paketTerakhir = db.attempts
    .filter((a) => a.package_id && a.mode === "belajar")
    .sort((a, b) => b.mulai_at.localeCompare(a.mulai_at))[0]?.package_id;
  const fokus = modelTerlemah(answers).slice(0, 3);
  const titikTren = tryouts.map((a, i) => ({
    id: a.id,
    label: `TO ${i + 1}`,
    total: skorList[i].total,
    lulus: skorList[i].lulusSemua,
  }));
  const kenaikan =
    skorList.length >= 2 ? (skorList.at(-1)!.total - skorList[0].total) / (skorList.length - 1) : null;
  const tertinggi = skorList.length ? Math.max(...skorList.map((x) => x.total)) : null;

  const ansBerjalan = berjalan ? store.answersOf(berjalan.id).sort((a, b) => a.nomor - b.nomor) : [];
  const sisaMs = berjalan?.batas_waktu_at ? new Date(berjalan.batas_waktu_at).getTime() - now : null;
  const gagal = skor?.per.filter((p) => !p.lulus) ?? [];

  return (
    <div className="flex flex-col gap-5">
      {/* Hero */}
      <section
        data-reveal
        className="relative grid gap-6 overflow-hidden rounded-[32px] bg-[linear-gradient(115deg,#0b1533_0%,#13296e_48%,#2450e6_100%)] py-7 pr-5 pl-9 text-white shadow-[0_30px_60px_-30px_rgb(20_48_140/0.6)] sm:py-10 sm:pr-10 sm:pl-[52px] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]"
      >
        <div className="jilid pointer-events-none absolute top-0 left-[18px] h-full w-[7px] text-white/85" aria-hidden />
        <div
          className="pointer-events-none absolute -right-20 -bottom-40 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgb(120_160_255/0.35),transparent_60%)]"
          aria-hidden
        />
        <div className="relative flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-white/[0.12] px-3 py-1.5 text-[12.5px] font-semibold tracking-[0.02em] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]">
              Streak belajar · {streak} hari
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.12] px-3 py-1.5 text-[12.5px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.14)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#6ee7a8]" aria-hidden />
              {answers.length} jawaban tercatat
            </span>
          </div>
          <h1 className="text-[30px] font-bold leading-[1.04] tracking-[-0.035em] sm:text-[44px]">
            Halo{s.nama_peserta ? `, ${s.nama_peserta}` : ""}. Siap <em className="text-[#b9cbff]">menaklukkan</em> SKD hari ini?
          </h1>
          <p className="max-w-[52ch] text-[15.5px] leading-relaxed text-[#c9d4f5]">
            {s.target_formasi ? (
              <>
                Target formasi: <b className="font-semibold text-white">{s.target_formasi}</b>.{" "}
              </>
            ) : null}
            {gagal.length
              ? `Fokus minggu ini: angkat ${gagal.map((p) => p.subtes).join(" & ")} melewati ambang ${gagal.map((p) => p.ambang).join(" & ")}.`
              : skor
                ? "Semua subtes di tryout terakhir sudah di atas ambang. Pertahankan dan percepat."
                : "Kerjakan tryout pertama untuk mengukur posisi Anda terhadap ambang batas."}
          </p>

          {berjalan && (
            <div className="flex max-w-[480px] flex-col gap-3.5 rounded-[20px] bg-white/[0.08] px-5 py-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]">
              <div className="flex justify-between gap-3 text-[13px] text-[#c9d4f5]">
                <span className="min-w-0 truncate">
                  Sesi berjalan · <b className="font-semibold text-white">{berjalan.judul}</b>
                </span>
                {sisaMs != null && (
                  <span className="shrink-0 font-mono text-white tabular">{formatMenitDetik(Math.ceil(Math.max(0, sisaMs) / 1000))}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-[7px]" aria-label={`${ansBerjalan.filter((a) => a.opsi_dipilih_id != null).length} dari ${ansBerjalan.length} soal dijawab`}>
                {ansBerjalan.slice(0, 20).map((a) => {
                  const isi = a.opsi_dipilih_id != null;
                  return (
                    <span
                      key={a.id}
                      aria-hidden
                      className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-[11px] font-semibold ${
                        isi ? "bg-white text-accent-hover" : "text-white/70 shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.4)]"
                      }`}
                    >
                      {a.nomor + 1}
                    </span>
                  );
                })}
                {ansBerjalan.length > 20 && <span className="self-center text-xs text-white/70">+{ansBerjalan.length - 20}</span>}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2.5">
            {berjalan ? (
              <HeroCta href={pathSesi(berjalan)}>Lanjutkan latihan</HeroCta>
            ) : !db.answers.length && pertama ? (
              <MulaiPaket paketId={pertama.id} mode="belajar" varian="inverse" className="!min-h-[54px] !pl-6">
                Mulai Paket {pertama.nomor}
              </MulaiPaket>
            ) : paketTerakhir ? (
              <MulaiPaket paketId={paketTerakhir} mode="belajar" varian="inverse" className="!min-h-[54px] !pl-6">
                Ulangi {PAKET.find((p) => p.id === paketTerakhir)?.nama.split(":")[0]}
              </MulaiPaket>
            ) : (
              <HeroCta href="/paket">Pilih paket latihan</HeroCta>
            )}
            <Link
              href="/paket"
              data-press
              className="inline-flex min-h-[54px] items-center rounded-full bg-white/10 px-5 text-[15px] font-medium text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)] hover:bg-white/[0.18]"
            >
              Buka bank soal
            </Link>
          </div>
        </div>

        {/* Kartu kaca: hitung mundur + kurikulum tuntas */}
        <div className="relative flex min-w-0 items-center justify-center">
          <div className="flex w-full max-w-[360px] flex-col gap-4 rounded-[26px] bg-white/10 p-6 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18),0_20px_40px_-20px_rgb(0_0_0/0.4)] backdrop-blur-[10px]">
            <div className="flex items-center justify-between">
              <span className="text-[12px] font-semibold tracking-[0.08em] text-[#c9d4f5] uppercase">Menuju CAT SKD</span>
              <span className="rounded-md bg-white/[0.14] px-2 py-0.5 text-[11.5px] font-semibold">BKN</span>
            </div>
            {sisa != null ? (
              <div className="text-center">
                <p className="text-[80px] font-extrabold leading-[0.9] tracking-[-0.06em] tabular sm:text-[104px]">{Math.max(0, sisa)}</p>
                <p className="aksen mt-1.5 text-[24px] text-[#b9cbff]">{sisa > 0 ? "hari lagi" : sisa === 0 ? "hari ini" : "sudah lewat"}</p>
                <p className="mt-1 text-[13px] text-[#c9d4f5]">Jadwal ujian: {tanggalUjianPanjang(s.tanggal_ujian)}</p>
              </div>
            ) : (
              <div className="py-3 text-center">
                <p className="aksen text-[26px] text-[#b9cbff]">Kapan ujiannya?</p>
                <p className="mt-1.5 text-[13px] text-[#c9d4f5]">Isi tanggal ujian untuk hitung mundur.</p>
                <Link href="/pengaturan" className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-bold text-accent-hover">
                  Atur tanggal <ArrowRight size={15} aria-hidden />
                </Link>
              </div>
            )}
            <div className="flex flex-col gap-2">
              <div className="h-2 overflow-hidden rounded-full bg-white/[0.16]">
                <div className="h-full rounded-full bg-[#6ee7a8]" style={{ width: `${Math.round(tuntas * 100)}%` }} />
              </div>
              <div className="flex justify-between text-[12.5px] text-[#c9d4f5]">
                <span>Bank soal sudah dicoba</span>
                <b className="font-semibold text-white tabular">{Math.round(tuntas * 100)}%</b>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Standar kelulusan */}
      <section data-reveal className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-bold tracking-[-0.02em] sm:text-[22px]">
            {skor ? "Standar kelulusan · tryout terakhir" : "Akurasi soal baru per subtes"}
          </h2>
          <p className="mt-1 text-[13.5px] text-muted">
            {skor && terakhir
              ? `${terakhir.judul} · ${tanggalPendek(terakhir.selesai_at!)} · ambang KepmenPAN-RB`
              : "Skor SKD muncul setelah tryout pertama selesai."}
          </p>
        </div>
        {skor && (
          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-semibold ${
              gagal.length ? "bg-danger-soft text-danger shadow-[inset_0_0_0_1px_#f8cfc4]" : "bg-success-soft text-success"
            }`}
          >
            {gagal.length ? (
              <>Belum lolos: {gagal.map((p) => `${p.subtes} kurang ${-p.selisih}`).join(", ")}</>
            ) : (
              <>
                <Check size={14} strokeWidth={2.75} aria-hidden /> Lolos semua ambang
              </>
            )}
          </span>
        )}
      </section>

      {skor && terakhir ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href={`/hasil/${terakhir.id}`}
            data-reveal
            data-press
            className="flex flex-col justify-between gap-4 rounded-[24px] bg-foreground p-6 text-white"
          >
            <span className="text-[12px] font-semibold tracking-[0.08em] text-[#9fb0dc] uppercase">Total skor</span>
            <p className="text-[64px] font-extrabold leading-[0.9] tracking-[-0.05em] tabular">
              <Hitung ke={skor.total} />
              <span className="text-[20px] font-medium tracking-normal text-[#7d8bb5]"> / 550</span>
            </p>
            <div className="flex items-center justify-between rounded-[14px] bg-white/[0.07] px-3.5 py-2.5 text-[13px]">
              <span className="text-[#9fb0dc]">{skorLalu ? "Dari tryout sebelumnya" : "Tryout pertama"}</span>
              <b className={skorLalu && skor.total < skorLalu.total ? "text-[#ff9a86]" : "text-[#6ee7a8]"}>
                {skorLalu ? `${skor.total - skorLalu.total >= 0 ? "+" : "−"}${Math.abs(skor.total - skorLalu.total)} poin` : "baseline"}
              </b>
            </div>
          </Link>
          {skor.per.map((p) => {
            const w = WARNA_SUBTES[p.subtes];
            const warna = p.selisih > 0 ? "text-success" : p.selisih === 0 ? "text-warn" : "text-danger";
            const status = p.selisih > 0 ? "Aman" : p.selisih === 0 ? "Tepat ambang" : "Di bawah PG";
            return (
              <article key={p.subtes} data-reveal className="relative flex flex-col gap-3.5 overflow-hidden rounded-[24px] bg-surface p-6 shadow-card">
                <div className={`absolute inset-x-0 top-0 h-1 ${w.isi}`} aria-hidden />
                <div className="flex items-center justify-between gap-2">
                  <span className={`rounded-lg px-2.5 py-1 text-[12.5px] font-bold ${w.lembut} ${w.tinta}`}>
                    {p.subtes} · {p.maks / 5} soal
                  </span>
                  <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold ${warna}`}>
                    <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
                    {status}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[40px] font-extrabold leading-none tracking-[-0.04em] whitespace-nowrap tabular">
                    {p.skor}
                    <span className="text-[15px] font-medium tracking-normal text-muted"> /{p.maks}</span>
                  </p>
                  <span className="text-[12.5px] text-muted">
                    PG <b className="text-foreground">{p.ambang}</b>
                  </span>
                </div>
                <div className="relative h-[9px] rounded-full bg-[#eef1f7]">
                  <div className={`absolute top-0 left-0 h-[9px] rounded-full ${w.isi}`} style={{ width: `${(p.skor / p.maks) * 100}%` }} />
                  <span className="absolute -top-[5px] h-[19px] w-0.5 rounded-full bg-foreground" style={{ left: `${(p.ambang / p.maks) * 100}%` }} aria-hidden />
                </div>
                <div className="flex justify-between text-[12.5px]">
                  <span className="text-muted">Fokus: {FOKUS_SUBTES[p.subtes]}</span>
                  <b className={`${warna} tabular`}>
                    {p.selisih > 0 ? "+" : ""}
                    {p.selisih}
                  </b>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Card className="sm:!p-7">
          <AkurasiSubtes answers={answers} />
          {tryoutPertama && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[13.5px] text-muted">
              <span className="max-w-[40ch]">
                {tryoutPertama.nama.split(":")[0]} jadi baseline: {tryoutPertama.soal_ids.length} soal, {tryoutPertama.durasi_menit} menit.
              </span>
              <MulaiPaket paketId={tryoutPertama.id} mode="simulasi">
                Mulai tryout
              </MulaiPaket>
            </div>
          )}
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="sm:!px-7 sm:!py-6">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold tracking-[-0.015em]">Tren skor tryout</h2>
              <p className="mt-1 text-[13px] text-muted">
                {titikTren.length} tryout · garis merah = ambang total {ambangTotal}
              </p>
            </div>
            {kenaikan != null && (
              <div className="flex gap-5">
                <div>
                  <p className="text-xs text-muted">Rata-rata naik</p>
                  <p className={`mt-0.5 text-[20px] font-bold tabular ${kenaikan >= 0 ? "text-success" : "text-danger"}`}>
                    {kenaikan >= 0 ? "+" : "−"}
                    {Math.abs(kenaikan).toLocaleString("id-ID", { maximumFractionDigits: 1 })}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted">Tertinggi</p>
                  <p className="mt-0.5 text-[20px] font-bold tabular">{tertinggi}</p>
                </div>
              </div>
            )}
          </div>
          {titikTren.length >= 2 ? (
            <TrenTryout titik={titikTren} ambang={ambangTotal} />
          ) : (
            <div>
              <div className="relative h-[150px] overflow-hidden rounded-[18px] bg-surface-3" aria-hidden>
                <svg viewBox="0 0 300 140" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                  <path d="M0,110 C60,105 90,80 140,82 S230,40 300,30" fill="none" stroke="var(--line-strong)" strokeWidth="2" strokeDasharray="4 6" />
                </svg>
              </div>
              <p className="mt-3 text-[13px] text-muted">Grafik tren muncul setelah dua tryout selesai.</p>
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[18px] font-bold tracking-[-0.015em]">Radar kelemahan</h2>
            <span className="rounded-lg bg-warn-soft px-2.5 py-1 text-xs font-semibold text-warn">Min. 3 jawaban</span>
          </div>
          {fokus.length ? (
            fokus.map((b) => {
              const m = MODEL_BY_ID.get(b.id);
              const w = m ? WARNA_SUBTES[m.subtes] : null;
              return (
                <Link
                  key={b.id}
                  href={`/strategi#${b.id}`}
                  data-press
                  className="flex flex-col gap-2 rounded-[18px] bg-surface-3 px-4 py-3.5 shadow-[inset_0_0_0_1px_#e8ecf4] hover:bg-[#eef2fb]"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className={`text-[11.5px] font-bold tracking-[0.06em] uppercase ${w?.tinta ?? "text-muted"}`}>
                      {m?.subtes} · {m?.aspek}
                    </span>
                    <span className="rounded-md bg-danger-soft px-2 py-0.5 text-xs font-bold text-danger tabular">
                      {b.acc == null ? "–" : `${Math.round(b.acc * 100)}%`} akurasi
                    </span>
                  </span>
                  <span className="text-[15px] font-semibold leading-snug">{namaModel(b.id)}</span>
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-accent">
                    Lihat trik cepat <ArrowRight size={14} aria-hidden />
                  </span>
                </Link>
              );
            })
          ) : (
            <div className="flex flex-1 flex-col justify-between gap-4 rounded-[18px] bg-surface-3 p-5">
              <p className="text-[14.5px] text-muted">
                {answers.length
                  ? "Belum ada model soal lemah dengan data cukup. Lanjutkan paket, atau coba drill deret selang-seling."
                  : "Model soal muncul di sini setelah dijawab minimal 3 kali. Mulai dengan drill deret selang-seling: 10 soal, ±5 menit."}
              </p>
              <MulaiDrill modelId="NUM-DER-03" varian="secondary">
                Mulai drill
              </MulaiDrill>
            </div>
          )}
        </Card>
      </div>

      {/* Minggu ini */}
      <Card className="grid items-center gap-5 sm:!px-7 md:grid-cols-[auto_minmax(0,1fr)] md:gap-8">
        <div>
          <h2 className="text-[18px] font-bold tracking-[-0.015em]">Minggu ini</h2>
          <p className="mt-1 text-[13.5px] text-muted">
            <b className="text-[22px] text-foreground tabular">{hari.size}</b> / {target} hari target · ≥ {s.ambang_hari_belajar_menit} menit per hari
          </p>
          <p className="mt-1 flex gap-4 text-[12.5px] text-muted tabular">
            <span>
              <Clock size={12} className="mr-1 inline" aria-hidden />
              {rMinggu.jumlahBaru} soal baru
            </span>
            <span>Akurasi {rMinggu.akurasiBaru == null ? "–" : `${Math.round(rMinggu.akurasiBaru * 100)}%`}</span>
          </p>
        </div>
        <PekanIni hari={hari} minggu={mingguList} />
      </Card>
    </div>
  );
}

function HeroCta({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      data-press
      className="inline-flex min-h-[54px] items-center gap-3 rounded-full bg-white py-2 pr-2 pl-6 text-[15.5px] font-bold text-accent-hover shadow-[0_12px_30px_-12px_rgb(0_0_0/0.5)]"
    >
      {children}
      <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-accent text-white">
        <ArrowRight size={17} strokeWidth={2.2} aria-hidden />
      </span>
    </Link>
  );
}

function PekanIni({ hari, minggu }: { hari: Set<string>; minggu: string[] }) {
  const hariIni = tanggalJakarta(new Date().toISOString());
  return (
    <ol aria-label="Hari belajar minggu ini" className="grid grid-cols-7 gap-1 sm:gap-2">
      {minggu.map((t, i) => {
        const isi = hari.has(t);
        const kini = t === hariIni;
        return (
          <li key={t} className={`flex flex-col items-center gap-2 rounded-2xl py-3 ${kini ? "bg-[#f2f5ff]" : ""}`}>
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full text-white sm:h-9 sm:w-9 ${
                isi ? "bg-accent" : kini ? "shadow-[inset_0_0_0_2px_var(--accent)]" : "shadow-[inset_0_0_0_1.5px_#cfd5e3]"
              }`}
            >
              {isi && <Check size={15} strokeWidth={3} aria-hidden />}
            </span>
            <span className={`text-xs ${kini ? "font-bold text-accent-hover" : "text-muted"}`}>{HARI[i]}</span>
            <span className="sr-only">{isi ? "belajar" : "belum"}</span>
          </li>
        );
      })}
    </ol>
  );
}
