"use client";
// Halaman Strategi: kartu trik per model soal (PRD §4.3 G, §5).
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { TEMPLATES } from "@content/templates";
import { BLUEPRINT, MODELS } from "@/lib/content";
import { kelompokkan, LABEL_STATUS, statusPenguasaan, type StatusPenguasaan } from "@/lib/progres";
import { jawabanTerhitung } from "@/lib/sesi";
import { opsiKunci } from "@/lib/scoring";
import { useDb } from "@/lib/store";
import type { ModelSoal, Subtes } from "@/lib/types";
import { MulaiDrill, MulaiKelemahan } from "./mulai";
import { BadgePenguasaan, Card, H1 } from "./ui";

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

export function StrategiView() {
  const db = useDb();
  const [cari, setCari] = useState("");
  const [status, setStatus] = useState<StatusPenguasaan | "">("");
  const [sorot, setSorot] = useState<string | null>(null);

  const statusModel = useMemo(() => {
    const per = kelompokkan(jawabanTerhitung(db.attempts, db.answers), (a) => a.model_id);
    return new Map(MODELS.map((m) => [m.id, statusPenguasaan(per.get(m.id) ?? [])]));
  }, [db.attempts, db.answers]);

  // Konten dirender di browser, jadi lompat ke #model dilakukan manual.
  useEffect(() => {
    const lompat = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id) return;
      setSorot(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    };
    lompat();
    window.addEventListener("hashchange", lompat);
    return () => window.removeEventListener("hashchange", lompat);
  }, []);

  const q = cari.trim().toLowerCase();
  const tampil = MODELS.filter(
    (m) =>
      (!q || `${m.id} ${m.nama} ${m.aspek}`.toLowerCase().includes(q)) &&
      (!status || statusModel.get(m.id) === status),
  );
  const subtesList: Subtes[] = ["TWK", "TIU", "TKP"];

  return (
    <div className="space-y-5">
      <H1>Strategi</H1>

      <Card className={`scroll-mt-4 ${sorot === "strategi-waktu" ? "ring-2 ring-accent" : ""}`}>
        <div id="strategi-waktu" className="scroll-mt-4" />
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-accent">Disematkan</p>
        <h2 className="mb-3 text-lg font-semibold">Strategi waktu SKD</h2>
        <p className="mb-2 text-[15px]">110 soal dalam 100 menit (±55 detik/soal). Alokasi ideal:</p>
        <ul className="mb-3 grid grid-cols-2 gap-2 text-sm tabular sm:grid-cols-4">
          <li className="rounded-lg bg-background p-2">TWK 30 × 40 dtk = <b>{BLUEPRINT.alokasi_waktu_ideal.TWK} mnt</b></li>
          <li className="rounded-lg bg-background p-2">TIU 35 × 60 dtk = <b>{BLUEPRINT.alokasi_waktu_ideal.TIU} mnt</b></li>
          <li className="rounded-lg bg-background p-2">TKP 45 × 35 dtk = <b>±{BLUEPRINT.alokasi_waktu_ideal.TKP} mnt</b></li>
          <li className="rounded-lg bg-background p-2">Cadangan ragu & cek = <b>±19 mnt</b></li>
        </ul>
        <ol className="list-decimal space-y-1 pl-5 text-[15px]">
          <li>Lewati soal jika sudah &gt; 2× waktu target. Tandai ragu, kembali di akhir.</li>
          <li>Jangan biarkan soal kosong: TKP kosong = 0, padahal opsi terburuk pun bernilai 1.</li>
          <li>Pakai cadangan ±19 menit untuk soal ragu, bukan untuk soal macet pertama kali.</li>
        </ol>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari model soal (mis. deret, BPUPKI)"
            className="min-h-11 w-full rounded-xl border border-line-strong bg-surface pr-3 pl-9"
          />
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as StatusPenguasaan | "")}
          className="min-h-11 rounded-xl border border-line-strong bg-surface px-3"
          aria-label="Filter status penguasaan"
        >
          <option value="">Semua status</option>
          {(Object.keys(LABEL_STATUS) as StatusPenguasaan[]).map((s) => (
            <option key={s} value={s}>
              {LABEL_STATUS[s]}
            </option>
          ))}
        </select>
      </div>

      {subtesList.map((s) => {
        const ms = tampil.filter((m) => m.subtes === s);
        if (!ms.length) return null;
        const aspek = [...new Set(ms.map((m) => m.aspek))];
        return (
          <section key={s} className="space-y-4">
            <h2 className="text-xl font-semibold">{s}</h2>
            {aspek.map((a) => (
              <div key={a} className="space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{a}</h3>
                {ms
                  .filter((m) => m.aspek === a)
                  .map((m) => (
                    <KartuModel key={m.id} m={m} status={statusModel.get(m.id)!} sorot={sorot === m.id} />
                  ))}
              </div>
            ))}
          </section>
        );
      })}
      {!tampil.length && <p className="text-muted">Tidak ada model soal yang cocok.</p>}
    </div>
  );
}

function KartuModel({ m, status, sorot }: { m: ModelSoal; status: StatusPenguasaan; sorot: boolean }) {
  const t = TEMPLATES[m.id];
  const contoh = useMemo(() => (t ? t.generate(20261124) : null), [t]);
  return (
    <article id={m.id} className={`scroll-mt-4 rounded-xl border bg-surface p-4 md:p-5 ${sorot ? "border-accent ring-2 ring-accent" : "border-line"}`}>
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs text-muted">
            {m.id} · {SUMBER[m.sumber]}
          </p>
          <h4 className="text-[17px] font-semibold">{m.nama}</h4>
        </div>
        <BadgePenguasaan status={status} />
      </div>

      <div className="space-y-3 text-[15px] leading-relaxed">
        <div>
          <p className="text-sm font-semibold">Cara cepat inti</p>
          <p>{m.cara_cepat_inti}</p>
        </div>
        <div>
          <p className="text-sm font-semibold">Jebakan umum</p>
          <ul className="list-disc pl-5">
            {m.jebakan_umum.map((j) => (
              <li key={j}>{j}</li>
            ))}
          </ul>
        </div>
        {m.subtes === "TKP" && (
          <div>
            <p className="text-sm font-semibold">Tangga skor opsi</p>
            <ol className="space-y-0.5">
              {TANGGA_TKP.map((x) => (
                <li key={x.skor} className="flex gap-2">
                  <span className="w-6 shrink-0 font-semibold tabular">{x.skor}</span>
                  {x.isi}
                </li>
              ))}
            </ol>
          </div>
        )}
        {contoh && (
          <details className="rounded-lg bg-background p-3">
            <summary className="cursor-pointer text-sm font-semibold">Contoh mini</summary>
            <p className="mt-2 whitespace-pre-line">{contoh.teks}</p>
            <p className="mt-1 text-sm">
              Jawaban: <b>{contoh.opsi.find((o) => o.id === opsiKunci(contoh))?.teks}</b>
            </p>
            <p className="mt-2 whitespace-pre-line text-sm text-muted">{contoh.cara_cepat}</p>
          </details>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {m.punya_generator && t ? (
          <MulaiDrill modelId={m.id} varian="secondary">
            Mulai drill (10 soal)
          </MulaiDrill>
        ) : (
          <MulaiKelemahan modelId={m.id} varian="secondary">
            Latih model ini
          </MulaiKelemahan>
        )}
      </div>
    </article>
  );
}
