"use client";
// Progres (PRD §4.3 H, P; §5): ringkasan → tren → kalender → penyebab salah → per topik → per model soal.
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check, Minus } from "lucide-react";
import { analisisWaktu } from "@/lib/analisis-waktu";
import { BLUEPRINT, MODELS, PAKET, namaModel, punyaGenerator } from "@/lib/content";
import { labelPenyebab, PENYEBAB_TKP, PENYEBAB_UMUM } from "@/lib/penyebab";
import {
  awalMinggu,
  geserHari,
  detikPerTanggal,
  hariBelajar,
  kelompokkan,
  ringkas,
  statusPenguasaan,
  tanggalJakarta,
  tanggalMingguIni,
  tanggalTerakhir,
  type StatusPenguasaan,
} from "@/lib/progres";
import { isTryout, jawabanTerhitung, skorAttempt, soalDariJawaban } from "@/lib/sesi";
import { useDb } from "@/lib/store";
import type { AttemptAnswer, PenyebabSalah, Subtes } from "@/lib/types";
import { MulaiDrill, MulaiKelemahan } from "./mulai";
import { BadgePenguasaan, Card, detik, H1, H2, persen } from "./ui";

const SUBTES: Subtes[] = ["TWK", "TIU", "TKP"];
const URUT_STATUS: Record<StatusPenguasaan, number> = { perlu_latihan: 0, hampir: 1, dikuasai: 2, belum_cukup_data: 3 };

export function ProgresView() {
  const db = useDb();
  const answers = useMemo(() => jawabanTerhitung(db.attempts, db.answers), [db.attempts, db.answers]);
  const [fSubtes, setFSubtes] = useState<Subtes | "">("");
  const [fTopik, setFTopik] = useState("");

  const r = ringkas(answers);
  const minggu = new Set(tanggalMingguIni());
  const hari = hariBelajar(answers, db.settings.ambang_hari_belajar_menit);
  const hariMingguIni = [...hari].filter((t) => minggu.has(t)).length;

  const tryouts = db.attempts
    .filter((a) => a.status === "selesai" && isTryout(a))
    .sort((a, b) => (a.selesai_at ?? "").localeCompare(b.selesai_at ?? ""));
  const terakhir = tryouts.at(-1);
  const skorTerakhir = terakhir ? skorAttempt(db.answers.filter((x) => x.attempt_id === terakhir.id), db.settings) : null;

  if (!answers.length) {
    return (
      <div className="space-y-4">
        <H1>Progres</H1>
        <Card>
          <p className="text-[15px]">Belum ada jawaban tercatat. Kerjakan satu paket atau drill dulu.</p>
          <Link href="/paket" className="mt-3 inline-block text-accent underline">
            Ke daftar paket
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <H1>Progres</H1>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card>
          <H2>Akurasi soal baru</H2>
          <p className="text-2xl font-bold tabular">{persen(r.akurasiBaru)}</p>
          <p className="text-xs text-muted tabular">
            {r.jumlahBaru} soal · ulangan {persen(r.akurasiUlangan)} ({r.jumlahUlangan})
          </p>
        </Card>
        <Card>
          <H2>Total dikerjakan</H2>
          <p className="text-2xl font-bold tabular">{answers.length}</p>
          <p className="text-xs text-muted tabular">
            rata {detik(r.rataWaktu)} / target {detik(r.rataTarget)}
          </p>
        </Card>
        <Card>
          <H2>Hari belajar minggu ini</H2>
          <p className="text-2xl font-bold tabular">
            {hariMingguIni} <span className="text-base font-normal text-muted">dari 4</span>
          </p>
        </Card>
        <Card>
          <H2>Tryout terakhir</H2>
          {skorTerakhir ? (
            <ul className="space-y-0.5 text-sm tabular">
              {skorTerakhir.per.map((p) => (
                <li key={p.subtes}>
                  <button
                    type="button"
                    onClick={() => setFSubtes(fSubtes === p.subtes ? "" : p.subtes)}
                    className={`flex w-full justify-between rounded px-1 hover:bg-background ${fSubtes === p.subtes ? "bg-accent-soft" : ""}`}
                  >
                    <span>{p.subtes}</span>
                    <span className={p.lulus ? "text-success" : "text-danger"}>
                      {p.skor} ({p.selisih >= 0 ? "+" : ""}
                      {p.selisih})
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Belum ada tryout.</p>
          )}
        </Card>
      </div>

      <Tren answers={answers} tryouts={tryouts.map((a) => ({ a, s: skorAttempt(db.answers.filter((x) => x.attempt_id === a.id), db.settings) }))} />

      <Kalender answers={answers} ambang={db.settings.ambang_hari_belajar_menit} hari={hari} />

      <DistribusiPenyebab answers={answers} />

      {tryouts.length > 0 && (
        <Card>
          <H2>Tren antar-tryout</H2>
          <table className="w-full text-sm tabular">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-1 font-medium">Tryout</th>
                <th className="py-1 text-right font-medium">Total</th>
                <th className="py-1 text-right font-medium">Macet</th>
                <th className="py-1 text-right font-medium">Kosong</th>
              </tr>
            </thead>
            <tbody>
              {tryouts.map((a) => {
                const xs = db.answers.filter((x) => x.attempt_id === a.id);
                const h = analisisWaktu({
                  answers: xs,
                  mulaiAt: a.mulai_at,
                  durasiMenit: PAKET.find((p) => p.id === a.package_id)?.durasi_menit ?? 100,
                  alokasiIdeal: BLUEPRINT.alokasi_waktu_ideal,
                });
                return (
                  <tr key={a.id} className="border-t border-line">
                    <td className="py-1.5">
                      <Link href={`/hasil/${a.id}`} className="text-accent underline-offset-2 hover:underline">
                        {a.judul} · {new Date(a.selesai_at!).toLocaleDateString("id-ID")}
                      </Link>
                    </td>
                    <td className="text-right">{skorAttempt(xs, db.settings).total}</td>
                    <td className="text-right">{h.macet.jumlah}</td>
                    <td className="text-right">{xs.filter((x) => x.opsi_dipilih_id == null).length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <TabelTopik answers={answers} aktif={fTopik} onPilih={(t) => setFTopik(fTopik === t ? "" : t)} />

      <TabelModel
        answers={answers}
        subtes={fSubtes}
        topik={fTopik}
        onReset={() => {
          setFSubtes("");
          setFTopik("");
        }}
        onSubtes={setFSubtes}
      />
    </div>
  );
}

function Batang({ nilai, maks, label, kanan, warna = "bg-accent" }: { nilai: number; maks: number; label: string; kanan: string; warna?: string }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-2 text-sm">
      <span className="truncate text-muted">{label}</span>
      <div className="h-3 rounded-full bg-line">
        <div className={`h-full rounded-full ${warna}`} style={{ width: `${maks ? (nilai / maks) * 100 : 0}%` }} />
      </div>
      <span className="text-right tabular">{kanan}</span>
    </div>
  );
}

function Tren({
  answers,
  tryouts,
}: {
  answers: AttemptAnswer[];
  tryouts: { a: { id: string; judul: string; selesai_at: string | null }; s: ReturnType<typeof skorAttempt> }[];
}) {
  const [semua, setSemua] = useState(false);
  const perMinggu = kelompokkan(
    answers.filter((a) => a.dijawab_at && a.pertama_kali),
    (a) => awalMinggu(tanggalJakarta(a.dijawab_at!)),
  );
  let minggu = [...perMinggu.keys()].sort();
  if (!semua) {
    const batas = awalMinggu(tanggalTerakhir(28)[0]);
    minggu = minggu.filter((m) => m >= batas);
  }
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <H2>Tren akurasi soal baru per minggu</H2>
        <div className="flex rounded-xl border border-line-strong p-0.5 text-xs">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={semua === v}
              onClick={() => setSemua(v)}
              className={`rounded-md px-2 py-1 ${semua === v ? "bg-accent text-white" : "text-muted"}`}
            >
              {v ? "Semua" : "4 minggu"}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        {minggu.map((m) => {
          const xs = perMinggu.get(m)!;
          const acc = xs.filter((x) => x.benar).length / xs.length;
          return (
            <Batang
              key={m}
              label={new Date(`${m}T00:00:00Z`).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "UTC" })}
              nilai={acc}
              maks={1}
              kanan={`${persen(acc)} (${xs.length})`}
            />
          );
        })}
        {!minggu.length && <p className="text-sm text-muted">Belum ada data di rentang ini.</p>}
      </div>
      {tryouts.length > 0 && (
        <>
          <p className="mt-4 mb-2 text-sm font-semibold">Skor tryout</p>
          <div className="space-y-2">
            {tryouts.map(({ a, s }) => (
              <Batang
                key={a.id}
                label={new Date(a.selesai_at!).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
                nilai={s.total}
                maks={550}
                kanan={`${s.total}`}
                warna={s.lulusSemua ? "bg-success" : "bg-danger"}
              />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

function Kalender({ answers, ambang, hari }: { answers: AttemptAnswer[]; ambang: number; hari: Set<string> }) {
  const tgl = tanggalTerakhir(28);
  // Mulai dari Senin agar baris = minggu.
  const awal = awalMinggu(tgl[0]);
  const semua: string[] = [];
  for (let d = new Date(`${awal}T00:00:00Z`); semua.length < 35; d.setUTCDate(d.getUTCDate() + 1)) {
    semua.push(d.toISOString().slice(0, 10));
    if (d.toISOString().slice(0, 10) === tgl.at(-1)) break;
  }
  const detikTgl = detikPerTanggal(answers);
  return (
    <Card>
      <H2>Hari belajar, 4 minggu terakhir</H2>
      <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
        {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((h) => (
          <span key={h} className="text-muted">
            {h}
          </span>
        ))}
        {semua.map((t) => {
          const ok = hari.has(t);
          const menit = Math.round((detikTgl.get(t) ?? 0) / 60);
          return (
            <div
              key={t}
              title={`${t}: ${menit} menit`}
              aria-label={`${t}: ${ok ? "hari belajar" : "bukan hari belajar"}, ${menit} menit`}
              className={`flex flex-col items-center rounded-md border py-1 ${ok ? "border-success/30 bg-success-soft text-success" : "border-line"}`}
            >
              <span className="tabular">{Number(t.slice(8))}</span>
              {ok ? <Check size={12} aria-hidden /> : menit > 0 ? <span className="tabular text-[10px] text-muted">{menit}m</span> : <Minus size={12} className="text-line" aria-hidden />}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted">Centang = total ≥ {ambang} menit mengerjakan soal (WIB). Angka = menit bila belum mencapai ambang.</p>
    </Card>
  );
}

function DistribusiPenyebab({ answers }: { answers: AttemptAnswer[] }) {
  const [subtes, setSubtes] = useState<Subtes | "">("");
  const [pilih, setPilih] = useState<PenyebabSalah | null>(null);
  const tglIni = tanggalMingguIni();
  const mingguIni = new Set(tglIni);
  const lalu = new Set(tglIni.map((t) => geserHari(t, -7)));
  const xs = answers.filter((a) => a.penyebab_salah && (!subtes || a.subtes === subtes));
  const opsi = subtes === "TKP" ? PENYEBAB_TKP : subtes ? PENYEBAB_UMUM : [...PENYEBAB_UMUM, ...PENYEBAB_TKP];
  const di = (set: Set<string>) => xs.filter((a) => a.dijawab_at && set.has(tanggalJakarta(a.dijawab_at)));
  const ini = di(mingguIni);
  const kemarin = di(lalu);
  const n = (list: AttemptAnswer[], p: PenyebabSalah) => list.filter((a) => a.penyebab_salah === p).length;
  const pct = (list: AttemptAnswer[], p: PenyebabSalah) => (list.length ? n(list, p) / list.length : null);

  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <H2>Distribusi penyebab salah</H2>
        <select
          value={subtes}
          onChange={(e) => {
            setSubtes(e.target.value as Subtes | "");
            setPilih(null);
          }}
          className="rounded-xl border border-line-strong bg-surface px-2 py-1 text-sm"
        >
          <option value="">Semua subtes</option>
          {SUBTES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      {!xs.length ? (
        <p className="text-sm text-muted">Belum ada penyebab salah tercatat.</p>
      ) : (
        <>
          <div className="space-y-1">
            {opsi
              .filter((p) => n(xs, p.id) > 0)
              .sort((a, b) => n(xs, b.id) - n(xs, a.id))
              .map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPilih(pilih === p.id ? null : p.id)}
                  aria-pressed={pilih === p.id}
                  className={`block w-full rounded-lg px-2 py-1.5 text-left hover:bg-background ${pilih === p.id ? "bg-accent-soft" : ""}`}
                >
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{p.label}</span>
                    <span className="tabular text-muted">
                      {n(xs, p.id)} · minggu ini {persen(pct(ini, p.id))} / lalu {persen(pct(kemarin, p.id))}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-line">
                    <div className="h-full rounded-full bg-danger" style={{ width: `${(n(xs, p.id) / xs.length) * 100}%` }} />
                  </div>
                </button>
              ))}
          </div>
          <p className="mt-2 text-xs text-muted tabular">
            Total {xs.length} jawaban salah dengan penyebab. Klik penyebab untuk melihat soalnya.
          </p>
          {pilih && (
            <ul className="mt-3 divide-y divide-line border-t border-line text-sm">
              {xs
                .filter((a) => a.penyebab_salah === pilih)
                .sort((a, b) => (b.dijawab_at ?? "").localeCompare(a.dijawab_at ?? ""))
                .map((a) => (
                  <li key={a.id} className="py-2">
                    <Link href={`/hasil/${a.attempt_id}`} className="hover:text-accent">
                      <span className="line-clamp-1">{soalDariJawaban(a)?.teks ?? a.question_id}</span>
                      <span className="text-xs text-muted">
                        {namaModel(a.model_id)} · {labelPenyebab(a.penyebab_salah!)} · {a.dijawab_at && new Date(a.dijawab_at).toLocaleDateString("id-ID")}
                      </span>
                    </Link>
                  </li>
                ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}

function SelRingkas({ xs }: { xs: AttemptAnswer[] }) {
  const r = ringkas(xs);
  return (
    <>
      <td className="px-2 py-2 text-right tabular">{xs.length}</td>
      <td className="px-2 py-2 text-right tabular font-medium">{persen(r.akurasiBaru)}</td>
      <td className="px-2 py-2 text-right tabular text-muted">{persen(r.akurasiUlangan)}</td>
      <td className={`px-2 py-2 text-right tabular ${(r.rataWaktu ?? 0) > (r.rataTarget ?? Infinity) ? "text-warn" : ""}`}>
        {r.rataWaktu == null ? "–" : `${Math.round(r.rataWaktu)}/${Math.round(r.rataTarget!)}`}
      </td>
      <td className="px-2 py-2 text-right tabular">{persen(r.benarTapiMenebak)}</td>
      <td className="px-2 py-2 text-sm">{r.penyebabTerbanyak ? labelPenyebab(r.penyebabTerbanyak) : "–"}</td>
    </>
  );
}

const KOLOM = ["Jml", "Baru", "Ulangan", "Waktu/target", "Menebak", "Penyebab terbanyak"];

function TabelTopik({ answers, aktif, onPilih }: { answers: AttemptAnswer[]; aktif: string; onPilih: (t: string) => void }) {
  const grup = [...kelompokkan(answers, (a) => `${a.subtes}|${a.topik}`).entries()].sort();
  return (
    <Card flush className="overflow-hidden">
      <div className="p-4 pb-0 md:p-5 md:pb-0">
        <H2>Per topik</H2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[14px]">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="sticky left-0 bg-surface px-4 py-2 font-medium">Topik</th>
              {KOLOM.map((k, i) => (
                <th key={k} className={`px-2 py-2 font-medium ${i < 5 ? "text-right" : ""}`}>
                  {k}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grup.map(([k, xs]) => {
              const [s, t] = k.split("|");
              return (
                <tr
                  key={k}
                  onClick={() => onPilih(t)}
                  className={`cursor-pointer border-t border-line hover:bg-background ${aktif === t ? "bg-accent-soft" : ""}`}
                >
                  <td className="sticky left-0 bg-inherit px-4 py-2">
                    <span className="text-xs text-muted">{s}</span> {t}
                  </td>
                  <SelRingkas xs={xs} />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="px-4 pb-3 text-xs text-muted md:px-5">Klik baris untuk memfilter tabel model soal. Baru = akurasi soal pertama kali dilihat.</p>
    </Card>
  );
}

function TabelModel({
  answers,
  subtes,
  topik,
  onReset,
  onSubtes,
}: {
  answers: AttemptAnswer[];
  subtes: Subtes | "";
  topik: string;
  onReset: () => void;
  onSubtes: (s: Subtes | "") => void;
}) {
  const per = kelompokkan(answers, (a) => a.model_id);
  const topikModel = new Map<string, string>();
  for (const a of answers) topikModel.set(a.model_id, a.topik);
  const baris = MODELS.filter((m) => (!subtes || m.subtes === subtes) && (!topik || topikModel.get(m.id) === topik || m.aspek === topik))
    .map((m) => {
      const xs = per.get(m.id) ?? [];
      return { m, xs, status: statusPenguasaan(xs), acc: ringkas(xs).akurasiBaru };
    })
    .sort((a, b) => (a.acc ?? 2) - (b.acc ?? 2) || URUT_STATUS[a.status] - URUT_STATUS[b.status]);

  return (
    <Card flush className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-0 md:p-5 md:pb-0">
        <H2>Per model soal</H2>
        <div className="flex items-center gap-2 text-sm">
          <select value={subtes} onChange={(e) => onSubtes(e.target.value as Subtes | "")} className="rounded-xl border border-line-strong bg-surface px-2 py-1">
            <option value="">Semua subtes</option>
            {SUBTES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {(subtes || topik) && (
            <button type="button" onClick={onReset} className="text-accent underline">
              Reset{topik ? ` (${topik})` : ""}
            </button>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-[14px]">
          <thead className="text-left text-xs text-muted">
            <tr>
              <th className="sticky left-0 z-10 bg-surface px-4 py-2 font-medium">Model soal</th>
              {KOLOM.map((k, i) => (
                <th key={k} className={`px-2 py-2 font-medium ${i < 5 ? "text-right" : ""}`}>
                  {k}
                </th>
              ))}
              <th className="px-2 py-2 font-medium">Status</th>
              <th className="px-2 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {baris.map(({ m, xs, status }) => (
              <tr key={m.id} className="border-t border-line">
                <td className="sticky left-0 z-10 max-w-[13rem] bg-surface px-4 py-2">
                  <Link href={`/strategi#${m.id}`} className="hover:text-accent">
                    <span className="block text-xs text-muted">{m.id}</span>
                    <span className="line-clamp-2">{m.nama}</span>
                  </Link>
                </td>
                <SelRingkas xs={xs} />
                <td className="px-2 py-2">
                  <BadgePenguasaan status={status} />
                </td>
                <td className="px-2 py-2">
                  {punyaGenerator(m.id) ? (
                    <MulaiDrill modelId={m.id} varian="small">
                      Drill
                    </MulaiDrill>
                  ) : (
                    <MulaiKelemahan modelId={m.id} varian="small">
                      Latih
                    </MulaiKelemahan>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-4 pb-3 text-xs text-muted md:px-5">
        Dikuasai: akurasi soal baru ≥ 80% dan waktu ≤ target (min. 10 jawaban). Hampir: 60–79% atau ≥ 80% tapi lambat. Perlu latihan: &lt; 60%.
      </p>
    </Card>
  );
}
