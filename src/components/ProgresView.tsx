"use client";
// Progres (PRD §4.3 H, P; §5): ringkasan → tren → kalender → penyebab salah → per topik → per model soal.
import Link from "next/link";
import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { analisisWaktu } from "@/lib/analisis-waktu";
import { BLUEPRINT, MODELS, PAKET, namaModel } from "@/lib/content";
import { labelPenyebab, SEMUA_PENYEBAB } from "@/lib/penyebab";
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
import { AkurasiSubtes, BatangAmbang, TrenTryout, BarisModelSoal, DaftarFokus, modelTerlemah, RaporSkor, TARGET_DIKUASAI } from "./rapor";
import { Card, detik, H1, H2, persen } from "./ui";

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
      <H1 label="Semua sesi" sub="Ringkasan seluruh jawaban: skor, akurasi per subtes, tren, dan model soal yang paling perlu dilatih.">
        Progres
      </H1>

      {/* Ringkasan angka: satu strip, bukan empat kartu */}
      <Card flush>
        <dl className="grid grid-cols-2 divide-line md:grid-cols-4 md:divide-x [&>div]:p-4 [&>div]:sm:p-5">
          <div>
            <dt className="text-[13px] text-muted">Akurasi soal baru</dt>
            <dd className="mt-1 font-mono text-[26px] font-semibold leading-none tracking-[-0.02em] tabular">{persen(r.akurasiBaru)}</dd>
            <dd className="mt-1.5 text-xs text-muted tabular">
              {r.jumlahBaru} soal · ulangan {persen(r.akurasiUlangan)}
            </dd>
          </div>
          <div>
            <dt className="text-[13px] text-muted">Total dikerjakan</dt>
            <dd className="mt-1 font-mono text-[26px] font-semibold leading-none tracking-[-0.02em] tabular">{answers.length}</dd>
            <dd className="mt-1.5 text-xs text-muted tabular">jawaban tercatat</dd>
          </div>
          <div className="border-t border-line md:border-t-0">
            <dt className="text-[13px] text-muted">Waktu per soal</dt>
            <dd
              className={`mt-1 font-mono text-[26px] font-semibold leading-none tracking-[-0.02em] tabular ${
                (r.rataWaktu ?? 0) > (r.rataTarget ?? Infinity) ? "text-warn" : ""
              }`}
            >
              {detik(r.rataWaktu)}
            </dd>
            <dd className="mt-1.5 text-xs text-muted tabular">target rata-rata {detik(r.rataTarget)}</dd>
          </div>
          <div className="border-t border-line md:border-t-0">
            <dt className="text-[13px] text-muted">Hari belajar minggu ini</dt>
            <dd className="mt-1 font-mono text-[26px] font-semibold leading-none tracking-[-0.02em] tabular">
              {hariMingguIni}
              <span className="text-base font-normal text-muted">/4</span>
            </dd>
            <dd className="mt-1.5 text-xs text-muted">≥ {db.settings.ambang_hari_belajar_menit} menit per hari</dd>
          </div>
        </dl>
      </Card>

      <div className={`grid gap-4 ${skorTerakhir ? "lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]" : ""}`}>
        {skorTerakhir && terakhir && (
          <Card className="md:!p-7">
            <RaporSkor
              per={skorTerakhir.per}
              judul={
                <>
                  Tryout terakhir ·{" "}
                  <Link href={`/hasil/${terakhir.id}`} className="text-accent hover:underline">
                    {terakhir.judul}
                  </Link>
                </>
              }
            />
          </Card>
        )}
        <Card className="self-start md:!p-7">
          <H2>Akurasi soal baru per subtes</H2>
          <div className="mt-4">
            <AkurasiSubtes answers={answers} />
          </div>
        </Card>
      </div>

      {modelTerlemah(answers).length > 0 && (
        <Card className="md:!p-7">
          <H2>Fokus latihan · 5 model soal terlemah</H2>
          <div className="mt-4">
            <DaftarFokus answers={answers} batas={5} />
          </div>
        </Card>
      )}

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

function Batang({ nilai, maks, label, kanan }: { nilai: number; maks: number; label: string; kanan: string }) {
  return (
    <div className="grid grid-cols-[4.5rem_minmax(0,1fr)_5.5rem] items-center gap-3 text-sm">
      <span className="truncate text-muted">{label}</span>
      <BatangAmbang nilai={nilai} maks={maks} ambang={TARGET_DIKUASAI} tebal="h-2" tooltip={<b className="font-mono tabular">{kanan}</b>} />
      <span className="text-right font-mono text-[13px] tabular">{kanan}</span>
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
        <div className="flex rounded-full bg-surface-2 p-1 text-xs ring-1 ring-line">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={semua === v}
              onClick={() => setSemua(v)}
              className={`min-h-8 rounded-full px-3 font-medium ${semua === v ? "bg-foreground text-surface" : "text-muted hover:text-foreground"}`}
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
        <div className="mt-8 border-t border-line pt-6">
          <H2>Total skor tryout</H2>
          <TrenTryout
            titik={tryouts.map(({ a, s }) => ({
              id: a.id,
              label: new Date(a.selesai_at!).toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
              total: s.total,
              lulus: s.lulusSemua,
            }))}
          />
        </div>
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
              className="flex flex-col items-center gap-1 py-1"
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full font-mono text-[12px] tabular ${
                  ok ? "bg-accent font-semibold text-white" : menit > 0 ? "text-foreground ring-[1.5px] ring-accent/40" : "text-muted ring-1 ring-line-strong"
                }`}
              >
                {Number(t.slice(8))}
              </span>
              <span className="h-3 font-mono text-[10px] leading-3 text-muted tabular">{!ok && menit > 0 ? `${menit}m` : ok ? <Check size={11} className="mx-auto text-accent" aria-hidden /> : ""}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-muted">Terisi = total ≥ {ambang} menit mengerjakan soal (WIB). Angka = menit bila belum mencapai ambang.</p>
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
  // Hanya penyebab yang muncul di data yang ditampilkan (filter n > 0 di bawah).
  const opsi = SEMUA_PENYEBAB;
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
          className="min-h-10 rounded-full bg-surface px-3 text-sm ring-1 ring-line-strong"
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
                  className={`-mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-2 text-left hover:bg-surface-2/70 ${pilih === p.id ? "bg-accent-soft" : ""}`}
                >
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{p.label}</span>
                    <span className="tabular text-muted">
                      {n(xs, p.id)} · minggu ini {persen(pct(ini, p.id))} / lalu {persen(pct(kemarin, p.id))}
                    </span>
                  </div>
                  <div className="h-2 rounded-[4px] bg-surface-2">
                    <div className="h-full rounded-r-[4px] bg-accent" style={{ width: `${(n(xs, p.id) / xs.length) * 100}%` }} />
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

function TabelTopik({ answers, aktif, onPilih }: { answers: AttemptAnswer[]; aktif: string; onPilih: (t: string) => void }) {
  const grup = [...kelompokkan(answers, (a) => `${a.subtes}|${a.topik}`).entries()].sort();
  return (
    <Card className="md:!p-7">
      <H2>Per topik</H2>
      <ul className="mt-3 grid gap-x-8 md:grid-cols-2">
        {grup.map(([k, xs]) => {
          const [s, t] = k.split("|");
          const r = ringkas(xs);
          const acc = r.akurasiBaru;
          const on = aktif === t;
          return (
            <li key={k} className="border-b border-line last:border-b-0 md:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPilih(t)}
                className={`-mx-2 block w-[calc(100%+1rem)] rounded-xl px-2 py-3 text-left ${on ? "bg-accent-soft" : "hover:bg-surface-2/70"}`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[14.5px]">
                    <span className="mr-1.5 text-xs font-semibold text-muted">{s}</span>
                    {t}
                  </span>
                  <span className="shrink-0 font-mono text-[13px] font-semibold tabular">{persen(acc)}</span>
                </span>
                <span className="mt-2 flex items-center gap-3">
                  <span className="flex-1">
                    <BatangAmbang
                      nilai={acc ?? 0}
                      maks={1}
                      ambang={TARGET_DIKUASAI}
                      tebal="h-1.5"
                    />
                  </span>
                  <span className="w-16 text-right text-xs text-muted tabular">{xs.length} jwb</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-muted">Klik topik untuk memfilter daftar model soal di bawah. Garis tegak = target 80%.</p>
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
  const [semua, setSemua] = useState(false);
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
    <Card className="md:!p-7">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div><H2>Model soal</H2><p className="-mt-2 text-[13px] text-muted">Urut dari akurasi terendah</p></div>
        <div className="flex items-center gap-2 text-sm">
          <select
            value={subtes}
            onChange={(e) => onSubtes(e.target.value as Subtes | "")}
            aria-label="Filter subtes"
            className="min-h-10 rounded-full bg-surface px-3 ring-1 ring-line-strong"
          >
            <option value="">Semua subtes</option>
            {SUBTES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          {(subtes || topik) && (
            <button type="button" onClick={onReset} className="min-h-10 px-1 font-medium text-accent hover:underline">
              Reset{topik ? ` (${topik})` : ""}
            </button>
          )}
        </div>
      </div>
      <ul className="divide-y divide-line">
        {(semua ? baris : baris.filter((b) => b.xs.length > 0).slice(0, 10)).map(({ m, xs, status, acc }) => {
          const r = ringkas(xs);
          const lambat = (r.rataWaktu ?? 0) > (r.rataTarget ?? Infinity);
          return (
            <BarisModelSoal
              key={m.id}
              b={{ id: m.id, xs, status, acc }}
              meta={
                xs.length > 0 && (
                  <>
                    {r.rataWaktu != null && (
                      <span className={`tabular ${lambat ? "text-warn" : ""}`}>
                        {Math.round(r.rataWaktu)}/{Math.round(r.rataTarget!)} dtk
                      </span>
                    )}
                    {r.benarTapiMenebak != null && r.benarTapiMenebak > 0 && (
                      <span className="tabular">menebak {persen(r.benarTapiMenebak)}</span>
                    )}
                    {r.penyebabTerbanyak && <span>· {labelPenyebab(r.penyebabTerbanyak)}</span>}
                  </>
                )
              }
            />
          );
        })}
      </ul>
      {(semua || baris.length > 10 || baris.some((b) => !b.xs.length)) && (
        <button
          type="button"
          onClick={() => setSemua(!semua)}
          className="mt-4 min-h-10 w-full rounded-xl text-sm font-medium text-accent ring-1 ring-line-strong hover:bg-surface-2"
        >
          {semua ? "Tampilkan 10 terlemah saja" : `Tampilkan semua ${baris.length} model soal`}
        </button>
      )}
      <p className="mt-4 text-xs text-muted">
        Dikuasai: akurasi soal baru ≥ 80% dan waktu ≤ target (min. 10 jawaban). Hampir: 60–79% atau ≥ 80% tapi lambat. Perlu latihan: &lt; 60%.
      </p>
    </Card>
  );
}
