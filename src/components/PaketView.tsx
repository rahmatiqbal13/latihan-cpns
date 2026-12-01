"use client";
// Daftar paket dan detail paket (pilih mode, layar aturan simulasi).
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, Check, Clock } from "lucide-react";
import { PAKET, SOAL_BY_ID } from "@/lib/content";
import { NILAI_MAKS } from "@/lib/scoring";
import { paketPunyaGenerator, pathSesi, semuaPernahDikerjakan } from "@/lib/sesi";
import { useDb } from "@/lib/store";
import type { Package, Subtes } from "@/lib/types";
import { MulaiPaket } from "./mulai";
import { Card, H1, H2, persen, WARNA_SUBTES } from "./ui";

function komposisi(p: Package): string {
  const n: Partial<Record<Subtes, number>> = {};
  for (const id of p.soal_ids) {
    const s = SOAL_BY_ID.get(id)?.subtes;
    if (s) n[s] = (n[s] ?? 0) + 1;
  }
  return Object.entries(n)
    .map(([s, k]) => `${s} ${k}`)
    .join(" · ");
}

function hitungSubtes(p: Package): Partial<Record<Subtes, number>> {
  const n: Partial<Record<Subtes, number>> = {};
  for (const id of p.soal_ids) {
    const x = SOAL_BY_ID.get(id)?.subtes;
    if (x) n[x] = (n[x] ?? 0) + 1;
  }
  return n;
}
/** Subtes tunggal paket, atau null bila campuran. */
function subtesPaket(p: Package): Subtes | null {
  const k = Object.keys(hitungSubtes(p)) as Subtes[];
  return k.length === 1 ? k[0] : null;
}

const TAB = ["Semua", "TWK", "TIU", "TKP"] as const;

export function DaftarPaketView() {
  const db = useDb();
  const sudah = new Set(db.answers.map((a) => a.question_id));
  const latihan = PAKET.filter((p) => p.jenis === "latihan");
  const tryout = PAKET.filter((p) => p.jenis === "tryout");
  const [tab, setTab] = useState<(typeof TAB)[number]>("Semua");
  const [pilih, setPilih] = useState<string | null>(() => {
    const jalan = db.attempts.find((a) => a.package_id && a.status === "berjalan")?.package_id;
    return jalan ?? latihan[0]?.id ?? tryout[0]?.id ?? null;
  });
  const tampil = latihan.filter((p) => tab === "Semua" || subtesPaket(p) === tab);
  const sel = PAKET.find((p) => p.id === pilih);
  const hitung = (t: (typeof TAB)[number]) => latihan.filter((p) => t === "Semua" || subtesPaket(p) === t).length;

  const status = (p: Package) => {
    const n = p.soal_ids.filter((id) => sudah.has(id)).length;
    const jalan = db.attempts.some((a) => a.package_id === p.id && a.status === "berjalan");
    return {
      n,
      tag: jalan ? "Berjalan" : n >= p.soal_ids.length ? "Tuntas" : n ? "Lanjutkan" : "Baru",
      gaya: jalan ? "bg-warn-soft text-warn" : n >= p.soal_ids.length ? "bg-success-soft text-success" : "bg-surface-2 text-muted",
    };
  };

  return (
    <div className="flex flex-col gap-5">
      <section
        data-reveal
        className="relative flex flex-wrap items-end justify-between gap-5 overflow-hidden rounded-[28px] bg-surface px-5 py-6 shadow-card sm:px-9 sm:py-8"
      >
        <div className="pointer-events-none absolute -top-[120px] -right-[60px] h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgb(36_80_230/0.14),transparent_65%)]" aria-hidden />
        <div className="relative">
          <span className="inline-block rounded-full bg-accent-soft px-3 py-1 text-[12.5px] font-semibold text-accent-hover">Standar BKN · KepmenPAN-RB</span>
          <h1 className="mt-3 text-[30px] font-bold leading-[1.05] tracking-[-0.035em] sm:text-[40px]">
            Bank soal &amp; <em className="text-accent">simulasi</em> CAT
          </h1>
          <p className="mt-2.5 max-w-[56ch] text-[15px] text-muted">
            {latihan.length} latihan per topik dan {tryout.length} tryout penuh. Pilih paket untuk melihat aturannya.
          </p>
        </div>
        <div role="tablist" aria-label="Filter subtes" className="relative flex flex-wrap gap-1.5">
          {TAB.map((t) => {
            const on = tab === t;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full py-0 pr-2 pl-3.5 text-[14px] font-semibold ${
                  on ? "bg-foreground text-white" : "bg-surface text-ink-2 shadow-[0_0_0_1px_var(--line)]"
                }`}
              >
                {t}
                <span className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs ${on ? "bg-white/[0.16]" : "bg-[#eef1f7]"}`}>
                  {hitung(t)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-4">
          {tryout.map((p) => {
            const n = hitungSubtes(p);
            const on = pilih === p.id;
            return (
              <button
                key={p.id}
                type="button"
                data-reveal
                aria-pressed={on}
                onClick={() => setPilih(p.id)}
                className={`relative grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-5 overflow-hidden rounded-[24px] bg-[linear-gradient(115deg,#0b1533_0%,#1a3bb3_100%)] px-5 py-5 text-left text-white sm:px-7 sm:py-6 ${
                  on ? "shadow-[0_0_0_3px_var(--background),0_0_0_5px_var(--accent)]" : "shadow-[0_20px_40px_-24px_rgb(11_21_51/0.5)]"
                }`}
              >
                <span className="flex min-w-0 flex-col gap-2.5">
                  <span className="flex flex-wrap gap-1.5">
                    <span className="rounded-full bg-white/[0.14] px-2.5 py-0.5 text-xs font-semibold">Simulasi penuh CAT</span>
                    <span className="rounded-full bg-[#6ee7a8]/20 px-2.5 py-0.5 text-xs font-semibold text-[#a7f3cc]">{status(p).tag}</span>
                  </span>
                  <span className="text-[22px] font-bold tracking-[-0.02em] sm:text-[24px]">{p.nama}</span>
                  <span className="flex flex-wrap gap-1.5 text-[12.5px] font-semibold">
                    {n.TWK != null && <span className="rounded-lg bg-[#0d8a55]/35 px-2.5 py-1">TWK {n.TWK}</span>}
                    {n.TIU != null && <span className="rounded-lg bg-[#5b8cff]/40 px-2.5 py-1">TIU {n.TIU}</span>}
                    {n.TKP != null && <span className="rounded-lg bg-[#e08a00]/40 px-2.5 py-1">TKP {n.TKP}</span>}
                    <span className="px-2.5 py-1 font-normal text-[#c9d4f5]">
                      {p.soal_ids.length} soal · {p.durasi_menit} menit
                    </span>
                  </span>
                </span>
                <span className="text-[64px] leading-[0.8] font-extrabold tracking-[-0.06em] text-white/[0.14] sm:text-[76px]" aria-hidden>
                  TO
                </span>
              </button>
            );
          })}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-3.5">
            {tampil.map((p) => {
              const sub = subtesPaket(p);
              const w = sub ? WARNA_SUBTES[sub] : null;
              const st = status(p);
              const on = pilih === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-reveal
                  aria-pressed={on}
                  onClick={() => setPilih(p.id)}
                  style={on ? { boxShadow: `0 0 0 2px ${w?.var ?? "var(--foreground)"}, 0 16px 30px -18px rgb(11 21 51 / 0.35)` } : undefined}
                  className="flex w-full flex-col gap-3 rounded-[22px] bg-surface p-5 text-left shadow-card"
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-[13px] font-extrabold text-muted">{String(p.nomor).padStart(2, "0")}</span>
                      <span className={`rounded-lg px-2 py-0.5 text-xs font-bold ${w ? `${w.lembut} ${w.tinta}` : "bg-surface-2 text-ink-2"}`}>
                        {komposisi(p)}
                      </span>
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.gaya}`}>{st.tag}</span>
                  </span>
                  <span className="min-h-[43px] text-[15.5px] leading-[1.38] font-semibold">{p.nama}</span>
                  <span className="flex w-full flex-col gap-1.5">
                    <span className="h-1.5 overflow-hidden rounded-full bg-[#eef1f7]">
                      <span
                        className={`block h-1.5 rounded-full ${w?.isi ?? "bg-foreground"}`}
                        style={{ width: `${(st.n / Math.max(1, p.soal_ids.length)) * 100}%` }}
                      />
                    </span>
                    <span className="flex justify-between text-[12.5px] text-muted tabular">
                      <span>
                        {p.soal_ids.length} soal · {p.durasi_menit} menit
                      </span>
                      <span>
                        {st.n}/{p.soal_ids.length}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {!tampil.length && <p className="rounded-[18px] bg-surface p-6 text-center text-muted shadow-card">Belum ada paket untuk subtes ini.</p>}
        </div>

        {sel && <PanelPaket p={sel} />}
      </div>
    </div>
  );
}

/** Panel aturan paket terpilih: ringkasan angka, aturan CAT, tombol mulai. */
function PanelPaket({ p }: { p: Package }) {
  const db = useDb();
  const tryout = p.jenis === "tryout";
  const berjalan = db.attempts.find((a) => a.package_id === p.id && a.status === "berjalan");
  return (
    <aside
      data-reveal
      className="w-full min-w-[min(100%,300px)] flex-[1_1_340px] overflow-hidden rounded-[26px] bg-surface shadow-raise lg:sticky lg:top-[84px] lg:max-w-[420px]"
    >
      <div className="border-b border-line bg-surface-3 p-6">
        <p className="text-xs font-bold tracking-[0.08em] text-muted uppercase">
          {tryout ? "Tryout penuh · aturan CAT" : `Paket ${p.nomor} · ${komposisi(p)}`}
        </p>
        <p className="mt-2 text-[20px] leading-[1.3] font-bold tracking-[-0.015em]">{p.nama}</p>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            [p.soal_ids.length, "soal"],
            [p.durasi_menit, "menit"],
            [Math.round((p.durasi_menit * 60) / Math.max(1, p.soal_ids.length)), "dtk/soal"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-[14px] bg-surface p-2.5 text-center shadow-[inset_0_0_0_1px_var(--line)]">
              <p className="text-[22px] font-extrabold tracking-[-0.03em] tabular">{v}</p>
              <p className="text-[11.5px] text-muted">{l}</p>
            </div>
          ))}
        </div>
      </div>
      <ul className="flex flex-col gap-3 px-6 py-5 text-[14px] leading-normal text-ink-2">
        <Aturan>Timer jalan dari jam mulai; refresh tidak menghentikannya.</Aturan>
        <Aturan>TWK/TIU benar +5, salah/kosong 0. TKP tiap opsi 1–5.</Aturan>
        {tryout && (
          <Aturan>
            Ambang: TWK {db.settings.ambang_twk}, TIU {db.settings.ambang_tiu}, TKP {db.settings.ambang_tkp}. Semua harus lolos.
          </Aturan>
        )}
        <Aturan>Lompat ke nomor mana pun, tandai ragu, ganti jawaban.</Aturan>
        <Aturan warna="bg-warn-fill">Soal sudah &gt; 2× waktu target? Tandai ragu, kembali di akhir.</Aturan>
      </ul>
      <div className="flex flex-col gap-2 px-6 pb-6">
        {berjalan ? (
          <Link
            href={pathSesi(berjalan)}
            data-press
            className="flex min-h-[54px] items-center justify-between rounded-full bg-accent py-2 pr-2 pl-6 font-bold text-white hover:bg-accent-hover"
          >
            Lanjutkan {berjalan.mode === "simulasi" ? "simulasi" : "mode belajar"}
            <span className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-white/20">
              <ArrowRight size={17} aria-hidden />
            </span>
          </Link>
        ) : (
          <MulaiPaket paketId={p.id} mode="simulasi" className="!min-h-[54px] w-full">
            Mulai {tryout ? "tryout" : "simulasi"}
          </MulaiPaket>
        )}
        {!tryout && !berjalan && (
          <MulaiPaket paketId={p.id} mode="belajar" varian="secondary" className="w-full">
            Mode Belajar (umpan balik per soal)
          </MulaiPaket>
        )}
        <Link href={`/paket/${p.id}`} className="mt-1 text-center text-sm font-semibold text-accent">
          Detail &amp; riwayat paket
        </Link>
      </div>
    </aside>
  );
}

function Aturan({ children, warna = "bg-accent" }: { children: React.ReactNode; warna?: string }) {
  return (
    <li className="flex gap-2.5">
      <span className={`mt-[5px] h-[9px] w-[9px] shrink-0 rounded-full ${warna}`} aria-hidden />
      {children}
    </li>
  );
}

export function DetailPaketView() {
  const { id } = useParams<{ id: string }>();
  const db = useDb();
  const p = PAKET.find((x) => x.id === id);
  const [generator, setGenerator] = useState(() => semuaPernahDikerjakan(id));
  if (!p) {
    return (
      <div className="space-y-3">
        <p>Paket tidak ditemukan.</p>
        <Link href="/paket" className="text-accent underline">
          Kembali
        </Link>
      </div>
    );
  }
  const tryout = p.jenis === "tryout";
  const berjalan = db.attempts
    .filter((a) => a.package_id === p.id && a.status === "berjalan")
    .sort((a, b) => b.mulai_at.localeCompare(a.mulai_at));
  const riwayat = db.attempts
    .filter((a) => a.package_id === p.id && a.status === "selesai")
    .sort((a, b) => (b.selesai_at ?? "").localeCompare(a.selesai_at ?? ""))
    .slice(0, 5);
  const punyaGen = paketPunyaGenerator(p.id);
  const subtes = [...new Set(p.soal_ids.map((x) => SOAL_BY_ID.get(x)?.subtes).filter(Boolean))] as Subtes[];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/paket" className="text-sm text-muted hover:text-foreground">
          ← Paket
        </Link>
        <H1>
          Paket {p.nomor}: {p.nama}
        </H1>
      </div>

      {berjalan.length > 0 && (
        <Card className="!bg-warn-soft">
          <p className="mb-2 font-medium">Ada sesi yang belum selesai</p>
          <div className="flex flex-wrap gap-2">
            {berjalan.map((a) => (
              <Link key={a.id} href={pathSesi(a)} className="inline-flex min-h-10 items-center rounded-full bg-accent px-4 text-sm font-bold text-white">
                Lanjutkan {a.mode === "simulasi" ? "simulasi" : "mode belajar"}
              </Link>
            ))}
          </div>
        </Card>
      )}

      {!tryout && (
        <Card>
          <H2>Mode Belajar</H2>
          <p className="mb-3 text-[15px]">
            Umpan balik langsung per soal: pilih jawaban → pilih keyakinan → pembahasan. Urutan soal dan opsi diacak. Timer berjalan tapi tidak memaksa selesai.
          </p>
          {punyaGen && (
            <label className="mb-3 flex items-start gap-3 rounded-2xl bg-surface-3 p-3 text-[15px] shadow-[inset_0_0_0_1px_var(--line)]">
              <input
                type="checkbox"
                checked={generator}
                onChange={(e) => setGenerator(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                Pakai soal baru dari generator
                <span className="block text-xs text-muted">
                  Soal yang pernah dikerjakan diganti soal generator dengan angka baru (untuk model yang punya generator).
                </span>
              </span>
            </label>
          )}
          <MulaiPaket paketId={p.id} mode="belajar" generator={generator} className="w-full sm:w-auto">
            Mulai Mode Belajar
          </MulaiPaket>
        </Card>
      )}

      <Card>
        <H2>{tryout ? "Aturan tryout" : "Mode Simulasi"}</H2>
        <ul className="mb-4 space-y-1.5 text-[15px]">
          <li className="flex gap-2">
            <Clock size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
            {p.soal_ids.length} soal dalam {p.durasi_menit} menit. Timer berjalan dari jam mulai; refresh tidak menghentikannya.
          </li>
          <li className="flex gap-2">
            <Check size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
            Penilaian: TWK/TIU benar 5, salah/kosong 0. TKP tiap opsi 1–5, kosong 0.
          </li>
          {tryout && (
            <li className="flex gap-2">
              <Check size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              Ambang batas: TWK {db.settings.ambang_twk}/{NILAI_MAKS.TWK}, TIU {db.settings.ambang_tiu}/{NILAI_MAKS.TIU}, TKP{" "}
              {db.settings.ambang_tkp}/{NILAI_MAKS.TKP}. Semua subtes harus lolos.
            </li>
          )}
          <li className="flex gap-2">
            <Check size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
            Bisa lompat ke nomor mana pun, tandai ragu, ganti atau kosongkan jawaban. Pembahasan terbuka setelah selesai.
          </li>
          <li className="flex gap-2">
            <Check size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
            Aturan lewati: jika satu soal sudah &gt; 2× waktu target, tandai ragu dan kembali di akhir.
          </li>
          {subtes.length > 1 && (
            <li className="flex gap-2">
              <Check size={18} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              Urutan: {subtes.join(" → ")}. Pintasan laptop: A–E memilih, ← → pindah soal.
            </li>
          )}
        </ul>
        <MulaiPaket paketId={p.id} mode="simulasi" varian={tryout ? "primary" : "secondary"} className="w-full sm:w-auto">
          Mulai {tryout ? "tryout" : "simulasi"} ({p.durasi_menit} menit)
        </MulaiPaket>
      </Card>

      {riwayat.length > 0 && (
        <Card>
          <H2>Riwayat</H2>
          <ul className="divide-y divide-line text-sm">
            {riwayat.map((a) => {
              const xs = db.answers.filter((x) => x.attempt_id === a.id);
              const benar = xs.filter((x) => x.benar).length;
              return (
                <li key={a.id}>
                  <Link href={`/hasil/${a.id}`} className="flex justify-between gap-3 py-2 hover:text-accent">
                    <span>
                      {new Date(a.selesai_at ?? a.mulai_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })} ·{" "}
                      {a.mode === "simulasi" ? "Simulasi" : "Belajar"}
                    </span>
                    <span className="tabular">
                      {benar}/{xs.length} benar ({persen(xs.length ? benar / xs.length : null)})
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
