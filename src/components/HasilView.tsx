"use client";
// Hasil sesi: ringkasan Mode Belajar/Drill (§4.1 A.5) dan hasil simulasi 3 tab (§4.1 C, §4.3 O, §5).
import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Check, ChevronDown, Clock, Flag, X } from "lucide-react";
import { analisisWaktu, isMacet } from "@/lib/analisis-waktu";
import { BLUEPRINT, MODEL_BY_ID, PAKET, namaModel, punyaGenerator } from "@/lib/content";
import { labelPenyebab, TINDAKAN } from "@/lib/penyebab";
import { kelompokkan, ringkas } from "@/lib/progres";
import { isTryout, opsiTampil, skorAttempt, soalDariJawaban } from "@/lib/sesi";
import { store, useDb } from "@/lib/store";
import { formatMenitDetik } from "@/lib/stopwatch";
import type { Attempt, AttemptAnswer, PenyebabSalah, PenyebabUmum } from "@/lib/types";
import { MulaiDrill, MulaiPaket, UlangiSalah } from "./mulai";
import { DaftarOpsi, LaporkanSoal, Pembahasan, PilihPenyebab, TeksSoal } from "./soal";
import { RaporSkor } from "./rapor";
import { BtnLink, Card, H1, H2, persen } from "./ui";

export function HasilView() {
  const { id } = useParams<{ id: string }>();
  const db = useDb();
  const attempt = db.attempts.find((a) => a.id === id);
  const answers = useMemo(
    () => db.answers.filter((a) => a.attempt_id === id).sort((a, b) => a.nomor - b.nomor),
    [db.answers, id],
  );
  if (!attempt) {
    return (
      <div className="space-y-3">
        <p>Hasil tidak ditemukan di perangkat ini.</p>
        <Link href="/" className="text-accent underline">
          Ke beranda
        </Link>
      </div>
    );
  }
  return attempt.mode === "simulasi" ? (
    <HasilSimulasi attempt={attempt} answers={answers} />
  ) : (
    <RingkasanSesi attempt={attempt} answers={answers} />
  );
}

// ---------------------------------------------------------------------------
// Ringkasan Mode Belajar / Drill / Kelemahan
// ---------------------------------------------------------------------------

function RingkasanSesi({ attempt, answers }: { attempt: Attempt; answers: AttemptAnswer[] }) {
  const r = ringkas(answers);
  const salah = answers.filter((a) => !a.benar);
  const menebak = answers.filter((a) => a.benar && a.keyakinan === "menebak");
  const benar = answers.length - salah.length;
  const perModel = [...kelompokkan(answers, (a) => a.model_id).entries()]
    .map(([m, xs]) => ({ m, n: xs.length, acc: xs.filter((x) => x.benar).length / xs.length }))
    .sort((a, b) => a.acc - b.acc || b.n - a.n);
  const terlemah = perModel.find((x) => x.acc < 1);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted">{attempt.judul}</p>
        <H1>Ringkasan sesi</H1>
      </div>

      <Card>
        <div className="grid grid-cols-3 gap-3 text-center">
          <Angka label="Benar" nilai={`${benar}/${answers.length}`} />
          <Angka label="Akurasi" nilai={persen(answers.length ? benar / answers.length : null)} />
          <Angka
            label="Rata waktu / target"
            nilai={`${Math.round(r.rataWaktu ?? 0)}/${Math.round(r.rataTarget ?? 0)} dtk`}
            buruk={(r.rataWaktu ?? 0) > (r.rataTarget ?? 0)}
          />
        </div>
      </Card>

      {r.penyebabTerbanyak && (
        <Card>
          <H2>Penyebab salah terbanyak</H2>
          <p className="mb-2 text-lg font-semibold">{labelPenyebab(r.penyebabTerbanyak)}</p>
          <TindakanPenyebab penyebab={r.penyebabTerbanyak} answers={salah} />
        </Card>
      )}

      {terlemah && (
        <Card>
          <H2>Model soal terlemah di sesi ini</H2>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{namaModel(terlemah.m)}</p>
              <p className="text-sm text-muted">
                Akurasi {persen(terlemah.acc)} dari {terlemah.n} soal
              </p>
            </div>
            <div className="flex gap-2">
              <BtnLink href={`/strategi#${terlemah.m}`} variant="secondary">
                Kartu strategi
              </BtnLink>
              {punyaGenerator(terlemah.m) && <MulaiDrill modelId={terlemah.m}>Drill model ini</MulaiDrill>}
            </div>
          </div>
        </Card>
      )}

      {menebak.length > 0 && (
        <Card>
          <H2>Benar tapi menebak ({menebak.length})</H2>
          <p className="mb-3 text-sm text-muted">Jawaban benar karena beruntung. Pelajari pembahasannya seperti soal salah.</p>
          <DaftarSoalLipat answers={menebak} attempt={attempt} />
        </Card>
      )}

      {salah.length > 0 && (
        <Card>
          <H2>Soal salah ({salah.length})</H2>
          <DaftarSoalLipat answers={salah} attempt={attempt} />
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {salah.length > 0 && <UlangiSalah attemptId={attempt.id}>Ulangi soal yang salah</UlangiSalah>}
        {attempt.model_id_drill && punyaGenerator(attempt.model_id_drill) && (
          <MulaiDrill modelId={attempt.model_id_drill} varian={salah.length ? "secondary" : "primary"}>
            Drill lagi (10 soal baru)
          </MulaiDrill>
        )}
        <BtnLink href="/paket" variant="secondary">
          Daftar paket
        </BtnLink>
      </div>
    </div>
  );
}

/** Tindakan per penyebab salah (§4.3 N). */
export function TindakanPenyebab({ penyebab, answers }: { penyebab: PenyebabSalah; answers: AttemptAnswer[] }) {
  const xs = answers.filter((a) => a.penyebab_salah === penyebab);
  const models = [...new Set(xs.map((a) => a.model_id))];
  if (penyebab.startsWith("tkp_")) {
    return (
      <p className="text-[15px]">
        Baca ulang tangga skor TKP di{" "}
        <Link className="text-accent underline" href={`/strategi#${models[0] ?? ""}`}>
          kartu strategi TKP
        </Link>
        : pilih opsi yang proaktif, solutif, sesuai aturan, dan kolaboratif.
      </p>
    );
  }
  const p = penyebab as PenyebabUmum;
  return (
    <div className="space-y-2 text-[15px]">
      <p>{TINDAKAN[p]}</p>
      {(p === "konsep" || p === "lupa" || p === "aturan" || p === "simpul") && (
        <ul className="flex flex-wrap gap-2">
          {models.map((m) => (
            <li key={m}>
              <BtnLink href={`/strategi#${m}`} variant="secondary">
                {namaModel(m)}
              </BtnLink>
            </li>
          ))}
        </ul>
      )}
      {(p === "hitung" || p === "pola") && (
        <div className="flex flex-wrap gap-2">
          {models.map((m) =>
            punyaGenerator(m) ? (
              <MulaiDrill key={m} modelId={m} varian="secondary">
                Drill: {namaModel(m)}
              </MulaiDrill>
            ) : (
              <BtnLink key={m} href={`/strategi#${m}`} variant="secondary">
                {namaModel(m)}
              </BtnLink>
            ),
          )}
        </div>
      )}
      {p === "baca" && <KataKunciTerlewat answers={xs} />}
      {(p === "pengecoh" || p === "tertukar") && (
        <ul className="space-y-2">
          {models.map((m) => (
            <li key={m} className="rounded-2xl bg-surface-3 p-3 shadow-[inset_0_0_0_1px_var(--line)]">
              <p className="mb-1 text-sm font-semibold">{namaModel(m)}: jebakan umum</p>
              <ul className="list-disc pl-5 text-sm">
                {MODEL_BY_ID.get(m)?.jebakan_umum.map((j) => <li key={j}>{j}</li>)}
              </ul>
            </li>
          ))}
        </ul>
      )}
      {p === "waktu" && (
        <BtnLink href="/strategi#strategi-waktu" variant="secondary">
          Kartu Strategi waktu SKD
        </BtnLink>
      )}
    </div>
  );
}

function KataKunciTerlewat({ answers }: { answers: AttemptAnswer[] }) {
  const kata = [...new Set(answers.flatMap((a) => soalDariJawaban(a)?.kata_kunci ?? []))];
  if (!kata.length) return <p className="text-sm text-muted">Soal-soal ini belum punya daftar kata kunci.</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {kata.map((k) => (
        <span key={k} className="rounded-md border border-warn/30 bg-warn-soft px-2 py-0.5 text-sm text-warn">
          {k}
        </span>
      ))}
    </div>
  );
}

function Angka({ label, nilai, buruk = false }: { label: string; nilai: string; buruk?: boolean }) {
  return (
    <div>
      <p className={`text-2xl font-bold tabular ${buruk ? "text-warn" : ""}`}>{nilai}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

/** Daftar soal yang bisa dibuka untuk melihat soal + pembahasan. */
function DaftarSoalLipat({
  answers,
  attempt,
  penyebabOpsional = false,
}: {
  answers: AttemptAnswer[];
  attempt: Attempt;
  penyebabOpsional?: boolean;
}) {
  return (
    <ul className="divide-y divide-line">
      {answers.map((a) => (
        <ItemSoal key={a.id} a={a} attempt={attempt} penyebabOpsional={penyebabOpsional} />
      ))}
    </ul>
  );
}

function ItemSoal({ a, attempt, penyebabOpsional }: { a: AttemptAnswer; attempt: Attempt; penyebabOpsional: boolean }) {
  const [buka, setBuka] = useState(false);
  const q = soalDariJawaban(a);
  if (!q) return null;
  const opsi = opsiTampil(q, a.urutan_opsi_ditampilkan);
  const kosong = a.opsi_dipilih_id == null;
  const macet = attempt.mode === "simulasi" && isMacet(a);
  return (
    <li className="py-2">
      <button
        type="button"
        onClick={() => setBuka(!buka)}
        aria-expanded={buka}
        className="flex w-full items-start gap-3 py-1 text-left"
      >
        <span className="w-8 shrink-0 pt-0.5 text-sm font-semibold tabular text-muted">{a.nomor + 1}</span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[15px]">{q.teks}</span>
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            {kosong ? (
              <span className="text-muted">Kosong</span>
            ) : a.benar ? (
              <span className="inline-flex items-center gap-1 text-success">
                <Check size={12} aria-hidden /> Benar
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-danger">
                <X size={12} aria-hidden /> {q.subtes === "TKP" ? `Skor ${a.skor}` : "Salah"}
              </span>
            )}
            {a.ditandai_ragu && (
              <span className="inline-flex items-center gap-1 text-warn">
                <Flag size={12} aria-hidden /> Ragu
              </span>
            )}
            {macet && (
              <span className="inline-flex items-center gap-1 text-warn">
                <Clock size={12} aria-hidden /> Macet
              </span>
            )}
            <span className="text-muted tabular">
              {Math.round(a.waktu_detik)}/{a.waktu_target_detik} dtk
            </span>
            {a.penyebab_salah && <span className="text-muted">· {labelPenyebab(a.penyebab_salah)}</span>}
          </span>
        </span>
        <ChevronDown size={18} className={`mt-1 shrink-0 text-muted transition-transform ${buka ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {buka && (
        <div className="mt-3 space-y-4 pb-3">
          <TeksSoal q={q} />
          <DaftarOpsi q={q} opsi={opsi} dipilih={a.opsi_dipilih_id} reveal disabled />
          <Pembahasan q={q} opsi={opsi} />
          {!a.benar && (penyebabOpsional || a.penyebab_salah) && (
            <PilihPenyebab
              q={q}
              nilai={a.penyebab_salah}
              disarankan={a.penyebab_disarankan}
              onPilih={(p) => store.addAnswer({ ...a, penyebab_salah: p })}
              opsional={penyebabOpsional}
            />
          )}
          <LaporkanSoal q={q} />
        </div>
      )}
    </li>
  );
}

// ---------------------------------------------------------------------------
// Hasil simulasi: Skor → Analisis waktu → Pembahasan
// ---------------------------------------------------------------------------

const TABS = ["Skor", "Analisis waktu", "Pembahasan"] as const;

function HasilSimulasi({ attempt, answers }: { attempt: Attempt; answers: AttemptAnswer[] }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Skor");
  return (
    <div className="space-y-5">
      <HeroHasil attempt={attempt} answers={answers} />
      <div role="tablist" className="grid grid-cols-3 rounded-[14px] bg-surface p-1 shadow-card">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-10 rounded-[10px] text-sm font-semibold ${tab === t ? "bg-foreground text-white" : "text-ink-2 hover:text-foreground"}`}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Skor" && <TabSkor attempt={attempt} answers={answers} />}
      {tab === "Analisis waktu" && <TabAnalisis attempt={attempt} answers={answers} />}
      {tab === "Pembahasan" && <TabPembahasan attempt={attempt} answers={answers} />}
    </div>
  );
}

/** Hero hasil simulasi: vonis, skor besar, aksi, dan empat angka ringkas. */
function HeroHasil({ attempt, answers }: { attempt: Attempt; answers: AttemptAnswer[] }) {
  const { settings } = useDb();
  const tryout = isTryout(attempt);
  const skor = skorAttempt(answers, settings);
  const ada = new Set(answers.map((a) => a.subtes));
  const maks = tryout ? 550 : [...ada].reduce((n, x) => n + answers.filter((a) => a.subtes === x).length * 5, 0);
  const kosong = answers.filter((a) => a.opsi_dipilih_id == null).length;
  const benar = answers.filter((a) => a.benar).length;
  const salah = answers.length - benar - kosong;
  const pct = answers.length ? benar / answers.length : 0;
  const durasi = formatMenitDetik(
    (new Date(attempt.selesai_at ?? attempt.mulai_at).getTime() - new Date(attempt.mulai_at).getTime()) / 1000,
  );
  const baik = tryout ? skor.lulusSemua : pct >= 0.6;
  const vonis = tryout
    ? skor.lulusSemua
      ? "Lolos semua ambang"
      : "Belum lolos ambang"
    : pct >= 0.8
      ? "Sangat baik"
      : pct >= 0.6
        ? "Cukup · perlu penguatan"
        : "Perlu latihan ulang";
  const angka: [string, React.ReactNode, string][] = [
    ["Benar", benar, "text-[#6ee7a8]"],
    ["Salah", salah, "text-[#ff9a86]"],
    ["Kosong", kosong, ""],
    ["Waktu", <span key="w" className="font-mono text-[26px] font-semibold">{durasi}</span>, ""],
  ];
  return (
    <section
      data-reveal
      className="grid gap-6 overflow-hidden rounded-[32px] bg-[linear-gradient(115deg,#0b1533_0%,#13296e_55%,#2450e6_100%)] px-5 py-7 text-white sm:px-10 sm:py-9 lg:grid-cols-2"
    >
      <div className="flex min-w-0 flex-col gap-3.5">
        <span
          className={`self-start rounded-full px-3 py-1.5 text-[12.5px] font-bold tracking-[0.04em] uppercase ${
            baik ? "bg-[#6ee7a8]/[0.16] text-[#a7f3cc]" : "bg-[#ff9a86]/[0.18] text-[#ffb4a6]"
          }`}
        >
          {vonis}
        </span>
        <p className="text-[15px] text-[#c9d4f5]">{attempt.judul}</p>
        <p className="text-[76px] leading-[0.85] font-extrabold tracking-[-0.06em] tabular sm:text-[112px]">
          {skor.total}
          <span className="text-[26px] font-medium tracking-normal text-[#9fb0dc]"> / {maks}</span>
        </p>
        <div className="mt-2 flex flex-wrap gap-2.5">
          {attempt.package_id && (
            <MulaiPaket paketId={attempt.package_id} mode="simulasi" varian="inverse">
              Ulangi paket
            </MulaiPaket>
          )}
          <BtnLink href="/" variant="ghostInverse">
            Ke beranda
          </BtnLink>
        </div>
      </div>
      <div className="grid grid-cols-2 content-center gap-2.5">
        {angka.map(([l, v, c]) => (
          <div key={l} className="rounded-[20px] bg-white/[0.08] p-4.5 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]">
            <p className="text-[12.5px] text-[#9fb0dc]">{l}</p>
            <p className={`mt-1 text-[36px] font-extrabold tracking-[-0.04em] tabular ${c}`}>{v}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function TabSkor({ attempt, answers }: { attempt: Attempt; answers: AttemptAnswer[] }) {
  const { settings } = useDb();
  // Dihitung ulang dengan ambang batas terbaru (§4.6).
  const s = skorAttempt(answers, settings);
  const ada = new Set(answers.map((a) => a.subtes));
  const tryout = isTryout(attempt);
  const per = s.per.filter((p) => ada.has(p.subtes));
  const maksPer = tryout
    ? undefined
    : Object.fromEntries(per.map((p) => [p.subtes, answers.filter((a) => a.subtes === p.subtes).length * 5]));
  const durasi = formatMenitDetik(
    (new Date(attempt.selesai_at ?? attempt.mulai_at).getTime() - new Date(attempt.mulai_at).getTime()) / 1000,
  );
  const dijawab = answers.filter((a) => a.opsi_dipilih_id != null).length;
  return (
    <Card className="md:!p-7">
      <RaporSkor
        per={per}
        ambangAktif={tryout}
        maksPer={maksPer}
        tanpaTotal
        judul={tryout ? "Skor SKD" : "Skor latihan simulasi (tanpa ambang batas)"}
        keterangan={
          <dl className="grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-3">
            <div>
              <dt>Waktu pengerjaan</dt>
              <dd className="mt-0.5 font-mono text-base font-semibold text-foreground tabular">{durasi}</dd>
            </div>
            <div>
              <dt>Soal dijawab</dt>
              <dd className="mt-0.5 font-mono text-base font-semibold text-foreground tabular">
                {dijawab}/{answers.length}
              </dd>
            </div>
            {tryout && (
              <div>
                <dt>Ambang batas</dt>
                <dd className="mt-0.5 font-mono text-base font-semibold text-foreground tabular">
                  {per.map((p) => p.ambang).join(" · ")}
                </dd>
              </div>
            )}
          </dl>
        }
      />
    </Card>
  );
}

function TabAnalisis({ attempt, answers }: { attempt: Attempt; answers: AttemptAnswer[] }) {
  const paket = PAKET.find((p) => p.id === attempt.package_id);
  const durasi = paket?.durasi_menit ?? 100;
  const tryout = isTryout(attempt);
  const h = analisisWaktu({ answers, mulaiAt: attempt.mulai_at, durasiMenit: durasi, alokasiIdeal: BLUEPRINT.alokasi_waktu_ideal });
  const ada = new Set(answers.map((a) => a.subtes));
  const alokasi = h.alokasi.filter((x) => ada.has(x.subtes));
  const maks = Math.max(...alokasi.map((x) => Math.max(x.terpakaiMenit, tryout ? x.idealMenit : 0)), 1);

  return (
    <div className="space-y-4">
      {h.temuan.length > 0 && (
        <Card>
          <H2>Temuan utama</H2>
          <ul className="list-disc space-y-1 pl-5 text-[15px]">
            {h.temuan.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <H2>Alokasi waktu per subtes</H2>
        <div className="space-y-3">
          {alokasi.map((x) => (
            <div key={x.subtes}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-medium">{x.subtes}</span>
                <span className="tabular text-muted">
                  {x.terpakaiMenit} menit
                  {tryout && (
                    <>
                      {" "}/ ideal {x.idealMenit} ({x.selisihMenit > 0 ? "+" : ""}
                      {x.selisihMenit})
                    </>
                  )}
                </span>
              </div>
              <div className="relative h-3 rounded-full bg-line">
                <div
                  className={`h-full rounded-full ${tryout && x.selisihMenit > 0 ? "bg-warn" : "bg-accent"}`}
                  style={{ width: `${(x.terpakaiMenit / maks) * 100}%` }}
                />
                {tryout && (
                  <div className="absolute top-[-3px] h-[18px] w-0.5 bg-foreground" style={{ left: `${(x.idealMenit / maks) * 100}%` }} title="Alokasi ideal" />
                )}
              </div>
            </div>
          ))}
          {tryout && <p className="text-xs text-muted">Garis hitam = alokasi ideal. Batang kuning = melebihi alokasi.</p>}
        </div>
      </Card>

      <Card>
        <H2>Soal macet (&gt; 2× waktu target)</H2>
        <p className="mb-2 text-[15px] tabular">
          <b>{h.macet.jumlah}</b> soal, total <b>{h.macet.totalMenit}</b> menit, <b>{h.macet.benar}</b> benar.
        </p>
        {h.macet.jumlah > 0 && (
          <ul className="divide-y divide-line text-sm">
            {h.macet.daftar.map((a) => (
              <li key={a.id} className="flex justify-between gap-3 py-1.5">
                <span>
                  <span className="inline-flex items-center gap-1 text-warn">
                    <Clock size={12} aria-hidden /> No. {a.nomor + 1}
                  </span>{" "}
                  <span className="text-muted">{namaModel(a.model_id)}</span>
                </span>
                <span className="shrink-0 tabular">
                  {Math.round(a.waktu_detik)}/{a.waktu_target_detik} dtk · {a.benar ? "benar" : a.opsi_dipilih_id ? "salah" : "kosong"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <H2>Akurasi per segmen waktu</H2>
        <div className="grid grid-cols-4 gap-2 text-center">
          {h.segmen.map((s) => (
            <div key={s.ke} className="rounded-lg bg-background p-2">
              <p className="text-xs text-muted tabular">
                {Math.round(s.dariMenit)}–{Math.round(s.sampaiMenit)} mnt
              </p>
              <p className="text-lg font-semibold tabular">{persen(s.akurasi)}</p>
              <p className="text-xs text-muted tabular">{s.dijawab} dijawab</p>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <dl className="grid gap-3 text-[15px] sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Dijawab di 2 menit terakhir</dt>
            <dd className="tabular">
              {h.duaMenitTerakhir.jumlah} soal, akurasi {persen(h.duaMenitTerakhir.akurasi)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Urutan pengerjaan subtes</dt>
            <dd>{h.urutanSubtes.join(" → ") || "–"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm text-muted">Kosong saat ujian berakhir</dt>
            <dd className="tabular">
              {h.kosong
                .filter((k) => ada.has(k.subtes))
                .map((k) => `${k.subtes}: ${k.tidakDibuka} tidak dibuka, ${k.dibukaTidakDijawab} dibuka tapi kosong`)
                .join(" · ")}
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}

type Filter = "Salah" | "Ragu" | "Kosong" | "Macet";

function TabPembahasan({ attempt, answers }: { attempt: Attempt; answers: AttemptAnswer[] }) {
  const [filter, setFilter] = useState<Set<Filter>>(new Set());
  const [topik, setTopik] = useState("");
  const [model, setModel] = useState("");
  const topikList = [...new Set(answers.map((a) => a.topik))];
  const modelList = [...new Set(answers.map((a) => a.model_id))];

  const cocok = (a: AttemptAnswer) =>
    (!filter.has("Salah") || (!a.benar && a.opsi_dipilih_id != null)) &&
    (!filter.has("Ragu") || a.ditandai_ragu) &&
    (!filter.has("Kosong") || a.opsi_dipilih_id == null) &&
    (!filter.has("Macet") || isMacet(a)) &&
    (!topik || a.topik === topik) &&
    (!model || a.model_id === model);
  const tampil = answers.filter(cocok);
  const aktif = filter.size > 0 || topik || model;

  const toggle = (f: Filter) =>
    setFilter((s) => {
      const n = new Set(s);
      if (n.has(f)) n.delete(f);
      else n.add(f);
      return n;
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(["Salah", "Ragu", "Kosong", "Macet"] as Filter[]).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter.has(f)}
            onClick={() => toggle(f)}
            className={`min-h-9 rounded-full border px-3 text-sm ${filter.has(f) ? "border-accent bg-accent-soft font-medium text-accent" : "border-line bg-surface"}`}
          >
            {f} ({answers.filter((a) => (f === "Salah" ? !a.benar && a.opsi_dipilih_id != null : f === "Ragu" ? a.ditandai_ragu : f === "Kosong" ? a.opsi_dipilih_id == null : isMacet(a))).length})
          </button>
        ))}
        <select value={topik} onChange={(e) => setTopik(e.target.value)} className="min-h-9 rounded-full border border-line bg-surface px-3 text-sm">
          <option value="">Semua topik</option>
          {topikList.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select value={model} onChange={(e) => setModel(e.target.value)} className="min-h-9 max-w-[14rem] rounded-full border border-line bg-surface px-3 text-sm">
          <option value="">Semua model soal</option>
          {modelList.map((m) => (
            <option key={m} value={m}>
              {namaModel(m)}
            </option>
          ))}
        </select>
        {aktif && (
          <button
            type="button"
            onClick={() => {
              setFilter(new Set());
              setTopik("");
              setModel("");
            }}
            className="text-sm text-accent underline"
          >
            Reset filter
          </button>
        )}
      </div>
      <p className="text-sm text-muted">
        {tampil.length} dari {answers.length} soal. Untuk soal salah, isi penyebab salah (opsional, disarankan).
      </p>
      <Card flush className="px-4 py-1 md:px-5 md:py-2">
        <DaftarSoalLipat answers={tampil} attempt={attempt} penyebabOpsional />
      </Card>
    </div>
  );
}

