"use client";
// Halaman Strategi: kartu trik per model soal (PRD §4.3 G, §5).
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { TEMPLATES } from "@content/templates";
import { BLUEPRINT, MODELS } from "@/lib/content";
import { kelompokkan, LABEL_STATUS, statusPenguasaan, type StatusPenguasaan } from "@/lib/progres";
import { jawabanTerhitung } from "@/lib/sesi";
import { opsiKunci } from "@/lib/scoring";
import { useDb } from "@/lib/store";
import type { ModelSoal } from "@/lib/types";
import { MulaiDrill, MulaiKelemahan } from "./mulai";
import { WARNA_SUBTES } from "./ui";

const SUMBER: Record<ModelSoal["sumber"], string> = {
  R: "R · kisi-kisi resmi",
  FR: "FR · laporan peserta",
  A: "A · hasil analisis",
};

const TANGGA_TKP = [
  { skor: 5, isi: "Proaktif, solutif, sesuai aturan, kolaboratif" },
  { skor: 4, isi: "Benar, tapi kurang inisiatif (mis. sekadar melapor)" },
  { skor: 3, isi: "Menunda atau netral" },
  { skor: 2, isi: "Menghindar atau pasif" },
  { skor: 1, isi: "Melanggar aturan, egois, atau agresif" },
];

const PER_HALAMAN = 10;
const TAB = ["Semua", "TWK", "TIU", "TKP"] as const;

const GAYA_STATUS: Record<StatusPenguasaan, string> = {
  dikuasai: "bg-success-soft text-success",
  hampir: "bg-accent-soft text-accent-hover",
  perlu_latihan: "bg-danger-soft text-danger",
  belum_cukup_data: "bg-surface-2 text-muted",
};

export function StrategiView() {
  const db = useDb();
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState<StatusPenguasaan | "">("");
  const [tab, setTab] = useState<(typeof TAB)[number]>("Semua");
  const [hal, setHal] = useState(0);
  const [pilih, setPilih] = useState<string>(MODELS[0]?.id ?? "");
  const [sorotWaktu, setSorotWaktu] = useState(false);

  const statusModel = useMemo(() => {
    const per = kelompokkan(jawabanTerhitung(db.attempts, db.answers), (a) => a.model_id);
    return new Map(MODELS.map((m) => [m.id, statusPenguasaan(per.get(m.id) ?? [])]));
  }, [db.attempts, db.answers]);

  const q = cari.trim().toLowerCase();
  const tampil = MODELS.filter(
    (m) =>
      (tab === "Semua" || m.subtes === tab) &&
      (!q || `${m.id} ${m.nama} ${m.aspek}`.toLowerCase().includes(q)) &&
      (!status || statusModel.get(m.id) === status),
  );
  const jumlahHal = Math.max(1, Math.ceil(tampil.length / PER_HALAMAN));
  const h = Math.min(hal, jumlahHal - 1);
  const irisan = tampil.slice(h * PER_HALAMAN, h * PER_HALAMAN + PER_HALAMAN);

  // Lompat ke #model: buka tab, halaman, dan detail model itu.
  useEffect(() => {
    const lompat = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      if (id === "strategi-waktu") {
        setSorotWaktu(true);
        requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
        return;
      }
      const m = MODELS.find((x) => x.id === id);
      if (!m) return;
      const daftar = MODELS.filter((x) => x.subtes === m.subtes);
      setTab(m.subtes);
      setCari("");
      setStatus("");
      setHal(Math.floor(daftar.findIndex((x) => x.id === id) / PER_HALAMAN));
      setPilih(id);
      requestAnimationFrame(() => document.getElementById("detail-model")?.scrollIntoView({ block: "start" }));
    };
    lompat();
    window.addEventListener("hashchange", lompat);
    return () => window.removeEventListener("hashchange", lompat);
  }, []);

  const detail = MODELS.find((m) => m.id === pilih) ?? irisan[0];
  const a = BLUEPRINT.alokasi_waktu_ideal;
  const cadangan = Math.max(0, 100 - a.TWK - a.TIU - a.TKP);

  return (
    <div className="flex flex-col gap-4">
      <section
        id="strategi-waktu"
        data-reveal
        className={`grid scroll-mt-24 items-center gap-6 rounded-[28px] bg-foreground px-5 py-6 text-white sm:px-8 sm:py-7 lg:grid-cols-[auto_minmax(0,1fr)] ${
          sorotWaktu ? "shadow-[0_0_0_3px_var(--background),0_0_0_5px_var(--accent)]" : ""
        }`}
      >
        <div>
          <span className="text-xs font-bold tracking-[0.08em] text-[#9fb0dc] uppercase">Disematkan</span>
          <h1 className="mt-2 text-[32px] leading-[1.05] font-bold tracking-[-0.03em] sm:text-[34px]">
            Strategi <em className="text-[#b9cbff]">waktu</em> SKD
          </h1>
          <p className="mt-2 text-[14px] text-[#c9d4f5]">110 soal dalam 100 menit · ±55 detik per soal</p>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div role="img" aria-label={`Alokasi waktu: TWK ${a.TWK} menit, TIU ${a.TIU}, TKP ${a.TKP}, cadangan ${cadangan}`} className="flex h-[46px] gap-[3px] overflow-hidden rounded-[14px] text-[13px] font-bold">
            <div className="flex items-center bg-twk px-3 whitespace-nowrap" style={{ flex: a.TWK }}>TWK {a.TWK}′</div>
            <div className="flex items-center bg-tiu px-3 whitespace-nowrap" style={{ flex: a.TIU }}>TIU {a.TIU}′</div>
            <div className="flex items-center bg-tkp px-3 whitespace-nowrap text-foreground" style={{ flex: a.TKP }}>TKP {a.TKP}′</div>
            <div
              className="flex items-center bg-[repeating-linear-gradient(135deg,rgb(255_255_255/0.14)_0_6px,rgb(255_255_255/0.06)_6px_12px)] px-3 whitespace-nowrap"
              style={{ flex: cadangan || 1 }}
            >
              Cadangan {cadangan}′
            </div>
          </div>
          <ol className="grid gap-2 text-[13px] leading-snug text-[#dbe3fb] sm:grid-cols-3">
            <li className="flex gap-2"><b className="text-white">1</b>Lewati bila &gt; 2× waktu target, tandai ragu.</li>
            <li className="flex gap-2"><b className="text-white">2</b>Jangan kosongkan TKP: opsi terburuk tetap 1.</li>
            <li className="flex gap-2"><b className="text-white">3</b>Cadangan untuk soal ragu, bukan soal macet.</li>
          </ol>
        </div>
      </section>

      <div data-reveal className="flex flex-wrap items-center gap-2.5">
        <div role="tablist" aria-label="Filter subtes" className="flex max-w-full gap-1 overflow-x-auto rounded-[14px] bg-surface p-1 shadow-card">
          {TAB.map((t) => {
            const on = tab === t;
            const n = MODELS.filter((m) => t === "Semua" || m.subtes === t).length;
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => {
                  setTab(t);
                  setHal(0);
                }}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-[10px] px-3 text-[14px] font-semibold whitespace-nowrap ${
                  on ? "bg-foreground text-white" : "text-ink-2"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${t === "Semua" ? (on ? "bg-white" : "bg-foreground") : WARNA_SUBTES[t].isi}`} aria-hidden />
                {t}
                <span className="text-xs font-medium opacity-75">{n}</span>
              </button>
            );
          })}
        </div>
        <label className="relative min-w-[min(100%,220px)] flex-[1_1_260px]">
          <Search size={16} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={cari}
            onChange={(e) => {
              setCari(e.target.value);
              setHal(0);
            }}
            placeholder="Cari model soal (mis. deret, BPUPKI)"
            aria-label="Cari model soal"
            className="min-h-[46px] w-full rounded-[14px] bg-surface pr-3.5 pl-10 text-[14.5px] shadow-card outline-none"
          />
        </label>
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as StatusPenguasaan | "");
            setHal(0);
          }}
          className="min-h-[46px] rounded-[14px] bg-surface px-3 text-[14px] shadow-card"
          aria-label="Filter status penguasaan"
        >
          <option value="">Semua status</option>
          {(Object.keys(LABEL_STATUS) as StatusPenguasaan[]).map((x) => (
            <option key={x} value={x}>
              {LABEL_STATUS[x]}
            </option>
          ))}
        </select>
        <span className="text-[13px] whitespace-nowrap text-muted tabular">
          {tampil.length ? `${h * PER_HALAMAN + 1}–${h * PER_HALAMAN + irisan.length} dari ${tampil.length} model` : "0 model"}
        </span>
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-3.5">
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-2.5">
            {irisan.map((m) => {
              const on = detail?.id === m.id;
              const w = WARNA_SUBTES[m.subtes];
              const st = statusModel.get(m.id)!;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setPilih(m.id);
                    if (window.innerWidth < 900)
                      requestAnimationFrame(() => document.getElementById("detail-model")?.scrollIntoView({ behavior: "smooth", block: "start" }));
                  }}
                  style={on ? { boxShadow: `0 0 0 2px ${w.var}` } : undefined}
                  className={`flex min-h-[104px] w-full flex-col gap-2 rounded-[18px] px-4 py-3.5 text-left shadow-card ${on ? w.lembut : "bg-surface"}`}
                >
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className={`flex items-center gap-1.5 font-mono text-[11.5px] font-semibold ${w.tinta}`}>
                      <span className={`h-2 w-2 rounded-full ${w.isi}`} aria-hidden />
                      {m.id}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${GAYA_STATUS[st]}`}>{LABEL_STATUS[st]}</span>
                  </span>
                  <span className="line-clamp-2 text-[14.5px] leading-[1.38] font-semibold">{m.nama}</span>
                  <span className="mt-auto text-xs text-muted">{m.aspek}</span>
                </button>
              );
            })}
          </div>
          {!tampil.length && <p className="rounded-[18px] bg-surface p-7 text-center text-muted shadow-card">Tidak ada model soal yang cocok.</p>}
          {jumlahHal > 1 && (
            <nav aria-label="Halaman" className="flex flex-wrap items-center justify-center gap-1.5">
              <TombolHal label="Halaman sebelumnya" disabled={h === 0} onClick={() => setHal(h - 1)}>
                <ChevronLeft size={16} aria-hidden />
              </TombolHal>
              {Array.from({ length: jumlahHal }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-current={i === h ? "page" : undefined}
                  onClick={() => setHal(i)}
                  className={`h-10 w-10 rounded-xl text-[14px] font-semibold tabular ${i === h ? "bg-accent text-white" : "bg-surface text-ink-2 shadow-card"}`}
                >
                  {i + 1}
                </button>
              ))}
              <TombolHal label="Halaman berikutnya" disabled={h >= jumlahHal - 1} onClick={() => setHal(h + 1)}>
                <ChevronRight size={16} aria-hidden />
              </TombolHal>
            </nav>
          )}
        </div>

        {detail && <DetailModel key={detail.id} m={detail} status={statusModel.get(detail.id)!} />}
      </div>
    </div>
  );
}

function TombolHal({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface shadow-card disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function DetailModel({ m, status }: { m: ModelSoal; status: StatusPenguasaan }) {
  const t = TEMPLATES[m.id];
  const contoh = useMemo(() => (t ? t.generate(20261124) : null), [t]);
  const w = WARNA_SUBTES[m.subtes];
  return (
    <aside
      id="detail-model"
      data-reveal
      className="flex w-full min-w-[min(100%,290px)] flex-[1_1_320px] scroll-mt-20 flex-col overflow-hidden rounded-[26px] bg-surface shadow-raise lg:sticky lg:top-[84px] lg:max-h-[calc(100dvh-104px)] lg:max-w-[400px]"
    >
      <div className="relative border-b border-line px-6 pt-5.5 pb-4.5">
        <div className={`absolute inset-x-0 top-0 h-1 ${w.isi}`} aria-hidden />
        <div className="flex items-center justify-between gap-2 pt-1">
          <span className={`font-mono text-xs font-semibold ${w.tinta}`}>
            {m.id} · {SUMBER[m.sumber]}
          </span>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${GAYA_STATUS[status]}`}>{LABEL_STATUS[status]}</span>
        </div>
        <h2 className="mt-2.5 text-[20px] leading-[1.3] font-bold tracking-[-0.015em]">{m.nama}</h2>
        <p className="mt-1 text-[13px] text-muted">
          {m.subtes} · {m.aspek}
        </p>
      </div>
      <div className="flex flex-col gap-4.5 overflow-auto px-6 py-5">
        <div className={`rounded-2xl p-4 ${w.lembut}`}>
          <p className={`mb-1.5 text-xs font-bold tracking-[0.06em] uppercase ${w.tinta}`}>Cara cepat inti</p>
          <p className="text-[14.5px] leading-relaxed">{m.cara_cepat_inti}</p>
        </div>
        <div>
          <p className="mb-2 text-xs font-bold tracking-[0.06em] text-danger uppercase">Jebakan umum</p>
          <ul className="flex flex-col gap-2">
            {m.jebakan_umum.map((j) => (
              <li key={j} className="flex gap-2.5 text-[14px] leading-normal">
                <span className="mt-[3px] flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-danger-soft text-[11px] font-extrabold text-danger" aria-hidden>
                  !
                </span>
                {j}
              </li>
            ))}
          </ul>
        </div>
        {m.subtes === "TKP" && (
          <div>
            <p className="mb-2 text-xs font-bold tracking-[0.06em] text-warn uppercase">Tangga skor opsi</p>
            <ol className="flex flex-col gap-1">
              {TANGGA_TKP.map((x) => (
                <li key={x.skor} className="flex items-center gap-2.5 text-[13.5px]">
                  <span
                    className={`flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold ${
                      x.skor >= 4 ? "bg-success-soft text-success" : x.skor === 3 ? "bg-warn-soft text-warn" : "bg-danger-soft text-danger"
                    }`}
                  >
                    {x.skor}
                  </span>
                  {x.isi}
                </li>
              ))}
            </ol>
          </div>
        )}
        {contoh && (
          <details className="rounded-2xl bg-surface-3 p-3.5">
            <summary className="cursor-pointer text-sm font-semibold">Contoh mini</summary>
            <p className="mt-2 text-[14px] whitespace-pre-line">{contoh.teks}</p>
            <p className="mt-1 text-sm">
              Jawaban: <b>{contoh.opsi.find((o) => o.id === opsiKunci(contoh))?.teks}</b>
            </p>
            <p className="mt-2 text-sm whitespace-pre-line text-muted">{contoh.cara_cepat}</p>
          </details>
        )}
      </div>
      <div className="border-t border-line px-6 pt-4 pb-5">
        {m.punya_generator && t ? (
          <MulaiDrill modelId={m.id} className="w-full">
            Mulai drill · 10 soal
          </MulaiDrill>
        ) : (
          <MulaiKelemahan modelId={m.id} className="w-full">
            Latih model ini
          </MulaiKelemahan>
        )}
      </div>
    </aside>
  );
}
