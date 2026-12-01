"use client";
// Komponen rapor: skor per subtes vs ambang, akurasi per subtes, tren tryout, dan daftar fokus.
// Mengikuti spesifikasi dataviz: batang tipis berujung 4px, warna status hanya untuk status (selalu + ikon + teks),
// besaran memakai satu warna (aksen), tooltip saat hover dan fokus, angka di teks berwarna tinta.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Check, X } from "lucide-react";
import { MODEL_BY_ID, namaModel, punyaGenerator } from "@/lib/content";
import { Hitung } from "@/lib/motion";
import { kelompokkan, LABEL_STATUS, ringkas, statusPenguasaan, type StatusPenguasaan } from "@/lib/progres";
import type { HasilSubtes } from "@/lib/scoring";
import type { AttemptAnswer, Subtes } from "@/lib/types";
import { MulaiDrill, MulaiKelemahan } from "./mulai";
import { BadgePenguasaan, WARNA_SUBTES } from "./ui";

gsap.registerPlugin(useGSAP);

const SUBTES: Subtes[] = ["TWK", "TIU", "TKP"];
const NAMA_SUBTES: Record<Subtes, string> = {
  TWK: "Wawasan Kebangsaan",
  TIU: "Intelegensia Umum",
  TKP: "Karakteristik Pribadi",
};
export const TARGET_DIKUASAI = 0.8;

/**
 * Batang horizontal satu nilai + penanda ambang. Fokus/hover menampilkan tooltip.
 * Ujung data membulat 4px, pangkal persegi; penanda ambang 2px tinta dengan celah permukaan 2px.
 */
export function BatangAmbang({
  nilai,
  maks,
  ambang,
  tooltip,
  tebal = "h-2.5",
  warna = "bg-accent",
}: {
  warna?: string;
  nilai: number;
  maks: number;
  ambang?: number;
  tooltip?: React.ReactNode;
  tebal?: string;
}) {
  const isi = useRef<HTMLDivElement>(null);
  const r = maks > 0 ? Math.max(0, Math.min(1, nilai / maks)) : 0;
  const a = ambang != null && maks > 0 ? Math.min(1, ambang / maks) : null;
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(isi.current, { scaleX: 0, duration: 1.1, ease: "expo.out", delay: 0.15 });
      });
      return () => mm.revert();
    },
    { dependencies: [r] },
  );
  return (
    <div className="group/bar relative py-2" tabIndex={tooltip ? 0 : undefined}>
      <div className={`relative rounded-full bg-[#eef1f7] ${tebal}`}>
        <div
          ref={isi}
          className={`h-full origin-left rounded-full ${warna} transition-[filter] duration-200 group-hover/bar:brightness-110`}
          style={{ width: `${r * 100}%` }}
        />
        {a != null && (
          <span
            className="absolute -top-1.5 -bottom-1.5 w-[2px] -translate-x-1/2 rounded-full bg-foreground shadow-[0_0_0_2px_var(--surface)]"
            style={{ left: `${a * 100}%` }}
            aria-hidden
          />
        )}
      </div>
      {tooltip && (
        <div
          role="tooltip"
          className="pointer-events-none absolute bottom-full z-10 mb-1 w-max max-w-[16rem] -translate-x-1/2 translate-y-1 rounded-xl bg-foreground px-3 py-2 text-[12.5px] leading-snug text-surface opacity-0 shadow-raise transition-[opacity,translate] duration-200 ease-spring group-hover/bar:translate-y-0 group-hover/bar:opacity-100 group-focus-visible/bar:translate-y-0 group-focus-visible/bar:opacity-100"
          style={{ left: `${Math.min(85, Math.max(15, r * 100))}%` }}
        >
          {tooltip}
        </div>
      )}
    </div>
  );
}

function Selisih({ n, lulus }: { n: number; lulus: boolean }) {
  return (
    <span
      className={`inline-flex min-w-[4.5rem] items-center justify-center gap-1 rounded-full px-2 py-0.5 font-mono text-xs font-semibold tabular ring-1 ring-inset ${
        lulus ? "bg-success-soft text-success ring-success/20" : "bg-danger-soft text-danger ring-danger/20"
      }`}
    >
      {lulus ? <Check size={12} strokeWidth={2.75} aria-hidden /> : <X size={12} strokeWidth={2.75} aria-hidden />}
      <span className="sr-only">{lulus ? "lulus," : "belum lulus,"}</span>
      {n >= 0 ? "+" : "−"}
      {Math.abs(n)}
    </span>
  );
}

/**
 * Rapor skor SKD. `ambangAktif=false` untuk simulasi non-tryout:
 * maksimum mengikuti jumlah soal, tanpa penanda ambang.
 */
export function RaporSkor({
  per,
  ambangAktif = true,
  maksPer,
  judul,
  keterangan,
  tanpaTotal = false,
}: {
  /** Sembunyikan angka total besar (mis. sudah tampil di hero). */
  tanpaTotal?: boolean;
  per: HasilSubtes[];
  ambangAktif?: boolean;
  maksPer?: Partial<Record<Subtes, number>>;
  judul?: React.ReactNode;
  keterangan?: React.ReactNode;
}) {
  const total = per.reduce((n, p) => n + p.skor, 0);
  const maksTotal = per.reduce((n, p) => n + (maksPer?.[p.subtes] ?? p.maks), 0);
  const gagal = per.filter((p) => !p.lulus);
  return (
    <div className="relative">
      {/* Tekstur bulatan LJK di sudut, memudar ke dalam. */}
      <div className="relative">
        {judul && <p className="text-[13px] font-medium text-muted">{judul}</p>}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <p className={`flex items-baseline gap-2 ${tanpaTotal ? "hidden" : ""}`}>
            <span className="text-[76px] font-extrabold leading-[0.85] tracking-[-0.06em] md:text-[104px]">
              <Hitung ke={total} />
            </span>
            <span className="font-mono text-sm text-muted tabular">/ {maksTotal}</span>
          </p>
          {ambangAktif && (
            <p
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold ring-1 ring-inset ${
                gagal.length ? "bg-danger-soft text-danger ring-danger/20" : "bg-success-soft text-success ring-success/20"
              }`}
            >
              {gagal.length ? <X size={14} strokeWidth={2.75} aria-hidden /> : <Check size={14} strokeWidth={2.75} aria-hidden />}
              {gagal.length ? `${gagal.map((p) => p.subtes).join(", ")} di bawah ambang` : "Lolos semua ambang"}
            </p>
          )}
        </div>
      </div>

      <ul className={`relative ${tanpaTotal ? "mt-5" : "mt-10"} divide-y divide-line border-y border-line`}>
        {per.map((p) => {
          const maks = maksPer?.[p.subtes] ?? p.maks;
          return (
            <li key={p.subtes} className="grid grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-x-5 py-4 sm:grid-cols-[9rem_minmax(0,1fr)_auto]">
              <div>
                <p className="text-[17px] font-semibold tracking-[-0.01em]">{p.subtes}</p>
                <p className="hidden text-xs text-muted sm:block">{NAMA_SUBTES[p.subtes]}</p>
              </div>
              <div className="flex items-center justify-end gap-2.5 sm:order-last">
                <span className="font-mono text-[15px] font-semibold tabular">
                  {p.skor}
                  <span className="font-normal text-muted">/{maks}</span>
                </span>
                {ambangAktif && <Selisih n={p.selisih} lulus={p.lulus} />}
              </div>
              <div className="col-span-2 sm:col-span-1">
                <BatangAmbang
                  warna={WARNA_SUBTES[p.subtes].isi}
                  nilai={p.skor}
                  maks={maks}
                  ambang={ambangAktif ? p.ambang : undefined}
                  tooltip={
                    <>
                      <b className="font-mono text-[14px] tabular">
                        {p.skor} / {maks}
                      </b>
                      <span className="block opacity-75">
                        {NAMA_SUBTES[p.subtes]}
                        {ambangAktif &&
                          ` · ambang ${p.ambang} · ${p.lulus ? `lebih ${p.selisih}` : `kurang ${-p.selisih}`} poin`}
                      </span>
                    </>
                  }
                />
              </div>
            </li>
          );
        })}
      </ul>
      {ambangAktif && (
        <p className="mt-3 flex items-center gap-2 text-xs text-muted">
          <span className="inline-block h-3 w-[2px] rounded-full bg-foreground" aria-hidden /> Ambang batas kelulusan per subtes. Sentuh atau
          arahkan kursor ke batang untuk rinciannya.
        </p>
      )}
      {keterangan && <div className="relative mt-6 text-[13px] text-muted">{keterangan}</div>}
    </div>
  );
}

/** Akurasi soal baru per subtes, dengan target 80% (batas "dikuasai"). */
export function AkurasiSubtes({ answers }: { answers: AttemptAnswer[] }) {
  const per = kelompokkan(answers, (a) => a.subtes);
  return (
    <div>
      <ul className="divide-y divide-line">
        {SUBTES.map((s) => {
          const xs = per.get(s) ?? [];
          const r = ringkas(xs);
          const acc = r.akurasiBaru;
          const capai = acc != null && acc >= TARGET_DIKUASAI;
          return (
            <li key={s} className="grid grid-cols-[3.5rem_minmax(0,1fr)_4.5rem] items-center gap-x-4 py-3 first:pt-0 last:pb-0">
              <span className={`w-fit rounded-lg px-2 py-0.5 text-[12.5px] font-bold ${WARNA_SUBTES[s].lembut} ${WARNA_SUBTES[s].tinta}`}>{s}</span>
              <BatangAmbang
                warna={WARNA_SUBTES[s].isi}
                nilai={acc ?? 0}
                maks={1}
                ambang={TARGET_DIKUASAI}
                tebal="h-2.5"
                tooltip={
                  <>
                    <b className="font-mono text-[14px] tabular">{acc == null ? "Belum ada data" : `${Math.round(acc * 100)}%`}</b>
                    <span className="block opacity-75">
                      {r.jumlahBaru} soal baru · target 80%
                    </span>
                  </>
                }
              />
              <span className="flex items-center justify-end gap-1 font-mono text-[15px] font-semibold tabular">
                {capai && <Check size={14} strokeWidth={2.5} className="text-success" aria-label="target tercapai" />}
                {acc == null ? <span className="text-muted">–</span> : `${Math.round(acc * 100)}%`}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex items-center gap-2 text-xs text-muted">
        <span className="inline-block h-3 w-[2px] rounded-full bg-foreground" aria-hidden /> Target 80% (batas &quot;dikuasai&quot;)
      </p>
    </div>
  );
}

/** Grafik garis total skor antar-tryout: satu seri, garis 2px, marker 8px bercincin, crosshair + tooltip. */
export function TrenTryout({ titik, ambang }: { titik: { id: string; label: string; total: number; lulus: boolean }[]; ambang?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  const [aktif, setAktif] = useState<number | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const H = 220;
  const pad = { l: 34, r: 14, t: 14, b: 26 };
  // Skala dinamis di sekitar data + ambang agar perubahan terlihat (bukan 0–550 yang datar).
  const nilai = [...titik.map((p) => p.total), ...(ambang != null ? [ambang] : [])];
  const lo = Math.max(0, Math.floor((Math.min(...nilai, 550) - 20) / 10) * 10);
  const maks = Math.min(550, Math.ceil((Math.max(...nilai, 0) + 20) / 10) * 10);
  const ticks = [lo, Math.round((lo + maks) / 2), maks];
  const n = titik.length;
  const x = (i: number) => (n <= 1 ? pad.l + (w - pad.l - pad.r) / 2 : pad.l + (i * (w - pad.l - pad.r)) / (n - 1));
  const y = (v: number) => pad.t + (1 - (v - lo) / Math.max(1, maks - lo)) * (H - pad.t - pad.b);
  const d = titik.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.total).toFixed(1)}`).join("");
  const area = n > 1 ? `${d}L${x(n - 1)},${y(lo)}L${x(0)},${y(lo)}Z` : "";
  const t = aktif != null ? titik[aktif] : null;

  function gerak(e: React.PointerEvent) {
    if (!box.current || !n) return;
    const rx = e.clientX - box.current.getBoundingClientRect().left;
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(x(i) - rx) < Math.abs(x(best) - rx)) best = i;
    setAktif(best);
  }

  return (
    <div>
      <div
        ref={box}
        className="relative touch-pan-y"
        style={{ height: H }}
        onPointerMove={gerak}
        onPointerDown={gerak}
        onPointerLeave={() => setAktif(null)}
      >
        {w > 0 && (
          <svg width={w} height={H} className="absolute inset-0 overflow-visible" role="img" aria-label="Tren total skor tryout">
            {ticks.map((v) => (
              <g key={v}>
                <line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
                <text x={pad.l - 8} y={y(v) + 4} textAnchor="end" className="fill-muted font-mono text-[10.5px]">
                  {v}
                </text>
              </g>
            ))}
            <defs>
              <linearGradient id="trenArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#2450e6" stopOpacity={0.22} />
                <stop offset="1" stopColor="#2450e6" stopOpacity={0} />
              </linearGradient>
            </defs>
            {area && <path d={area} fill="url(#trenArea)" />}
            {ambang != null && (
              <g>
                <line x1={pad.l} x2={w - pad.r} y1={y(ambang)} y2={y(ambang)} stroke="var(--danger-fill)" strokeWidth={1.5} strokeDasharray="5 5" />
                <text x={w - pad.r} y={y(ambang) + 15} textAnchor="end" className="fill-danger text-[11.5px] font-semibold">
                  Ambang {ambang}
                </text>
              </g>
            )}
            {n > 1 && <path d={d} fill="none" stroke="var(--accent)" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />}
            {t && aktif != null && (
              <line x1={x(aktif)} x2={x(aktif)} y1={pad.t} y2={y(lo)} stroke="var(--foreground)" strokeOpacity={0.25} strokeWidth={1} />
            )}
            {titik.map((p, i) => (
              <circle key={p.id} cx={x(i)} cy={y(p.total)} r={aktif === i || i === n - 1 ? 7 : 5} fill={i === n - 1 ? "var(--accent)" : "var(--surface)"} stroke="var(--accent)" strokeWidth={3} />
            ))}
            {titik.map((p, i) =>
              n <= 6 || i === 0 || i === n - 1 ? (
                <text key={`l${p.id}`} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted text-[11px]">
                  {p.label}
                </text>
              ) : null,
            )}
            {n > 0 && (
              <text x={x(n - 1)} y={y(titik[n - 1].total) - 12} textAnchor={n > 1 ? "end" : "middle"} className="fill-foreground font-mono text-[12px] font-semibold">
                {titik[n - 1].total}
              </text>
            )}
          </svg>
        )}
        {t && aktif != null && (
          <div
            className="pointer-events-none absolute z-10 w-max -translate-x-1/2 rounded-xl bg-foreground px-3 py-2 text-[12.5px] text-surface shadow-raise"
            style={{ left: Math.min(Math.max(x(aktif), 70), w - 70), top: Math.max(0, y(t.total) - 64) }}
          >
            <b className="font-mono text-[14px] tabular">{t.total}</b>
            <span className="ml-1.5 opacity-75">{t.label}</span>
            <span className="mt-0.5 flex items-center gap-1 opacity-90">
              {t.lulus ? <Check size={12} strokeWidth={2.75} aria-hidden /> : <X size={12} strokeWidth={2.75} aria-hidden />}
              {t.lulus ? "lolos semua ambang" : "ada subtes di bawah ambang"}
            </span>
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>Total skor per tryout</caption>
        <tbody>
          {titik.map((p) => (
            <tr key={p.id}>
              <th>{p.label}</th>
              <td>{p.total}</td>
              <td>{p.lulus ? "lolos" : "belum lolos"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type BarisModel = { id: string; xs: AttemptAnswer[]; acc: number | null; status: StatusPenguasaan };

/** Model soal terlemah: minimal `minJawaban`, belum dikuasai, urut akurasi naik. */
export function modelTerlemah(answers: AttemptAnswer[], minJawaban = 3): BarisModel[] {
  return [...kelompokkan(answers, (a) => a.model_id).entries()]
    .filter(([, xs]) => xs.length >= minJawaban)
    .map(([id, xs]) => ({ id, xs, acc: ringkas(xs).akurasiBaru, status: statusPenguasaan(xs) }))
    .filter((x) => x.status !== "dikuasai")
    .sort((a, b) => (a.acc ?? 0) - (b.acc ?? 0));
}

export function TombolLatih({ modelId, varian = "small", children }: { modelId: string; varian?: "small" | "secondary" | "primary"; children?: React.ReactNode }) {
  return punyaGenerator(modelId) ? (
    <MulaiDrill modelId={modelId} varian={varian}>
      {children ?? "Drill"}
    </MulaiDrill>
  ) : (
    <MulaiKelemahan modelId={modelId} varian={varian}>
      {children ?? "Latih"}
    </MulaiKelemahan>
  );
}

/** Baris model soal: nama, akurasi (batang), jumlah, status, aksi. Ramah HP: tanpa tabel lebar. */
export function BarisModelSoal({ b, nomor, meta }: { b: BarisModel; nomor?: number; meta?: React.ReactNode }) {
  const m = MODEL_BY_ID.get(b.id);
  const acc = b.acc;
  return (
    <li className="group/row grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 py-4 first:pt-0 last:pb-0">
      {nomor != null ? (
        <span className="flex h-9 w-9 items-center justify-center rounded-full font-mono text-[13px] font-semibold ring-[1.5px] ring-foreground/20 tabular transition-colors duration-300 ease-spring group-hover/row:bg-foreground group-hover/row:text-surface">
          {nomor}
        </span>
      ) : (
        <span className="w-0" />
      )}
      <div className="min-w-0">
        <Link href={`/strategi#${b.id}`} className="block truncate font-medium hover:text-accent">
          {namaModel(b.id)}
        </Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <span>{m?.subtes}</span>
          <span aria-hidden>·</span>
          <span className="tabular">{b.xs.length} jawaban</span>
          {b.status !== "belum_cukup_data" ? (
            <BadgePenguasaan status={b.status} />
          ) : (
            b.xs.length > 0 && <span className="text-xs">({LABEL_STATUS.belum_cukup_data.toLowerCase()})</span>
          )}
          {meta}
        </p>
        <div className="mt-1 flex max-w-md items-center gap-3">
          <div className="flex-1">
            <BatangAmbang
              nilai={acc ?? 0}
              maks={1}
              ambang={TARGET_DIKUASAI}
              tebal="h-1.5"
              tooltip={
                <>
                  <b className="font-mono text-[14px] tabular">{acc == null ? "Belum ada data" : `${Math.round(acc * 100)}% benar`}</b>
                  <span className="block opacity-75">soal baru · target 80%</span>
                </>
              }
            />
          </div>
          <span className="w-10 text-right font-mono text-[13px] font-semibold tabular">{acc == null ? "–" : `${Math.round(acc * 100)}%`}</span>
        </div>
      </div>
      <div className="self-center">
        <TombolLatih modelId={b.id} />
      </div>
    </li>
  );
}

/** Daftar fokus: model terlemah, bernomor. */
export function DaftarFokus({ answers, batas = 3 }: { answers: AttemptAnswer[]; batas?: number }) {
  const list = modelTerlemah(answers).slice(0, batas);
  if (!list.length) return null;
  return (
    <ol className="divide-y divide-line">
      {list.map((b, i) => (
        <BarisModelSoal key={b.id} b={b} nomor={i + 1} />
      ))}
    </ol>
  );
}
