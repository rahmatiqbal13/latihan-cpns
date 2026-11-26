"use client";
// Beranda: satu aksi utama → ringkasan → rekomendasi (PRD §5).
import Link from "next/link";
import { ArrowRight, Check, Target } from "lucide-react";
import { PAKET, namaModel, punyaGenerator } from "@/lib/content";
import { Hitung } from "@/lib/motion";
import { hariBelajar, kelompokkan, ringkas, statusPenguasaan, tanggalJakarta, tanggalMingguIni } from "@/lib/progres";
import { isTryout, jawabanTerhitung, pathSesi, sesiBerjalanTerakhir, skorAttempt } from "@/lib/sesi";
import { store, useDb } from "@/lib/store";
import { MulaiDrill, MulaiKelemahan, MulaiPaket } from "./mulai";
import { BtnLink, Card, H1, H2 } from "./ui";

const TARGET_HARI = 4;
const HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

const tanggalPanjang = () =>
  new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Jakarta" }).format(
    new Date(),
  );

/** Tujuh bulatan seperti LJK: terisi = hari belajar tercapai. */
function PekanLJK({ hari, minggu }: { hari: Set<string>; minggu: string[] }) {
  const hariIni = tanggalJakarta(new Date().toISOString());
  return (
    <ol className="flex gap-2" aria-label={`Hari belajar minggu ini: ${hari.size} dari ${TARGET_HARI}`}>
      {minggu.map((t, i) => {
        const isi = hari.has(t);
        const kini = t === hariIni;
        return (
          <li key={t} className="flex flex-col items-center gap-1.5">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full text-white ${
                isi ? "bg-accent" : kini ? "ring-2 ring-accent/50 ring-offset-2 ring-offset-surface" : "ring-[1.5px] ring-line-strong"
              }`}
              aria-hidden
            >
              {isi && <Check size={14} strokeWidth={2.75} />}
            </span>
            <span className={`text-[11px] ${kini ? "font-semibold text-foreground" : "text-muted"}`}>{HARI[i]}</span>
            <span className="sr-only">{isi ? "belajar" : "belum"}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function BerandaView() {
  const db = useDb();
  const answers = jawabanTerhitung(db.attempts, db.answers);
  const berjalan = sesiBerjalanTerakhir(db.attempts);
  const mingguList = tanggalMingguIni();
  const minggu = new Set(mingguList);
  const hari = new Set([...hariBelajar(answers, db.settings.ambang_hari_belajar_menit)].filter((t) => minggu.has(t)));
  const mingguIni = answers.filter((a) => a.dijawab_at && minggu.has(tanggalJakarta(a.dijawab_at)));
  const rMinggu = ringkas(mingguIni);

  const tryoutTerakhir = db.attempts
    .filter((a) => a.status === "selesai" && isTryout(a))
    .sort((a, b) => (b.selesai_at ?? "").localeCompare(a.selesai_at ?? ""))[0];
  const skorTryout = tryoutTerakhir ? skorAttempt(store.answersOf(tryoutTerakhir.id), db.settings) : null;

  // Rekomendasi: model dengan akurasi soal baru terendah (min. 3 jawaban).
  const kandidat = [...kelompokkan(answers, (a) => a.model_id).entries()]
    .filter(([, xs]) => xs.length >= 3)
    .map(([m, xs]) => ({ m, acc: ringkas(xs).akurasiBaru ?? 0, status: statusPenguasaan(xs) }))
    .filter((x) => x.status !== "dikuasai")
    .sort((a, b) => a.acc - b.acc);
  const rekom = kandidat[0];

  const paketTerakhir = db.attempts
    .filter((a) => a.package_id && a.mode === "belajar")
    .sort((a, b) => b.mulai_at.localeCompare(a.mulai_at))[0]?.package_id;
  const pertama = PAKET.find((p) => p.jenis === "latihan");

  return (
    <div className="space-y-4">
      <H1 label={<span className="capitalize">{tanggalPanjang()}</span>}>Beranda</H1>

      {/* Aksi utama + pekan belajar */}
      <Card className="overflow-hidden !p-0">
        <div className="grid md:grid-cols-[1fr_auto]">
          <div className="space-y-4 p-5 md:p-7">
            {berjalan ? (
              <>
                <div>
                  <p className="text-[13px] font-medium text-warn">Sesi belum selesai</p>
                  <p className="mt-1 text-xl font-semibold tracking-[-0.01em]">{berjalan.judul}</p>
                </div>
                <Link
                  href={pathSesi(berjalan)}
                  data-press
                  className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-accent-hover sm:w-auto"
                >
                  Lanjutkan latihan
                  <ArrowRight size={18} aria-hidden className="transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </>
            ) : !db.answers.length && pertama ? (
              <>
                <div>
                  <p className="text-[13px] font-medium text-muted">Langkah pertama</p>
                  <p className="mt-1 text-xl font-semibold tracking-[-0.01em]">Mulai dari Paket {pertama.nomor}</p>
                  <p className="mt-1 max-w-[46ch] text-[15px] text-muted">{pertama.nama}</p>
                </div>
                <MulaiPaket paketId={pertama.id} mode="belajar" className="w-full sm:w-auto">
                  Mulai Paket {pertama.nomor} (Mode Belajar)
                </MulaiPaket>
              </>
            ) : (
              <>
                <div>
                  <p className="text-[13px] font-medium text-muted">Latihan hari ini</p>
                  <p className="mt-1 text-xl font-semibold tracking-[-0.01em]">
                    {hari.size >= TARGET_HARI ? "Target minggu ini sudah tercapai" : "Satu sesi pendek sudah cukup"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {paketTerakhir && (
                    <MulaiPaket paketId={paketTerakhir} mode="belajar">
                      Ulangi {PAKET.find((p) => p.id === paketTerakhir)?.nama.split(":")[0]}
                    </MulaiPaket>
                  )}
                  <BtnLink href="/paket" variant={paketTerakhir ? "secondary" : "primary"}>
                    Pilih paket
                  </BtnLink>
                </div>
              </>
            )}
          </div>

          <div className="border-t border-line bg-surface-2/60 p-5 md:border-t-0 md:border-l md:p-7">
            <p className="mb-3 flex items-baseline justify-between gap-6 text-[13px] text-muted">
              <span className="font-medium">Minggu ini</span>
              <span className="tabular">
                <b className="text-base font-semibold text-foreground">{hari.size}</b> / {TARGET_HARI} hari
              </span>
            </p>
            <PekanLJK hari={hari} minggu={mingguList} />
            <p className="mt-3 text-xs text-muted">Terisi bila ≥ {db.settings.ambang_hari_belajar_menit} menit mengerjakan soal.</p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-5">
        <Card className="md:col-span-2">
          <H2>Akurasi soal baru · minggu ini</H2>
          <p className="text-[40px] font-semibold leading-none tracking-[-0.03em]">
            {rMinggu.akurasiBaru == null ? <span className="text-muted">–</span> : <Hitung ke={rMinggu.akurasiBaru * 100} akhiran="%" />}
          </p>
          <p className="mt-2 text-[13px] text-muted tabular">{rMinggu.jumlahBaru} soal baru dikerjakan</p>
        </Card>

        <Card className="md:col-span-3">
          <H2>Tryout terakhir</H2>
          {skorTryout ? (
            <ul className="divide-y divide-line text-[15px] tabular">
              {skorTryout.per.map((p) => (
                <li key={p.subtes} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="font-medium">{p.subtes}</span>
                  <span className="flex items-center gap-3">
                    <span className="font-mono font-semibold">{p.skor}</span>
                    <span
                      className={`min-w-14 rounded-full px-2 py-0.5 text-center text-xs font-medium ${
                        p.lulus ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
                      }`}
                    >
                      {p.selisih >= 0 ? "+" : ""}
                      {p.selisih}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="max-w-[40ch] text-[15px] text-muted">
              Belum ada tryout. Tryout 1 nanti dipakai sebagai baseline skor Anda.
            </p>
          )}
        </Card>
      </div>

      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-3.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <Target size={18} strokeWidth={1.75} aria-hidden />
            </span>
            {rekom ? (
              <div>
                <p className="text-[13px] font-medium text-muted">Rekomendasi · model soal terlemah</p>
                <p className="mt-0.5 font-semibold">{namaModel(rekom.m)}</p>
                <p className="text-sm text-muted tabular">Akurasi soal baru {Math.round(rekom.acc * 100)}%</p>
              </div>
            ) : (
              <div>
                <p className="text-[13px] font-medium text-muted">Rekomendasi</p>
                <p className="mt-0.5 max-w-[48ch] text-[15px]">
                  Belum cukup data. Coba drill deret selang-seling: 10 soal, sekitar 5 menit.
                </p>
              </div>
            )}
          </div>
          {rekom ? (
            punyaGenerator(rekom.m) ? (
              <MulaiDrill modelId={rekom.m} className="shrink-0">Latih model ini</MulaiDrill>
            ) : (
              <MulaiKelemahan modelId={rekom.m} className="shrink-0">Latih model ini</MulaiKelemahan>
            )
          ) : (
            <MulaiDrill modelId="NUM-DER-03" varian="secondary" className="shrink-0">
              Mulai drill
            </MulaiDrill>
          )}
        </div>
      </Card>
    </div>
  );
}
