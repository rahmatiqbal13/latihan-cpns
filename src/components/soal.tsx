"use client";
// Tampilan soal, opsi, pembahasan, penyebab salah, dan laporan soal (PRD §4.3 B/I/N, §4.5, §5).
import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Check, Flag, X } from "lucide-react";
import { namaModel } from "@/lib/content";
import { labelPenyebab, pilihanPenyebab } from "@/lib/penyebab";
import { opsiKunci } from "@/lib/scoring";
import { store, uid, useDb, type QuestionReport } from "@/lib/store";
import { ChipSubtes } from "./ui";
import { isGenerated, type AnyQuestion, type Opsi, type PenyebabSalah } from "@/lib/types";

const HURUF = ["A", "B", "C", "D", "E"];

/** SVG berasal dari konten repo yang tervalidasi (bukan input pengguna). */
function Svg({ markup, className = "" }: { markup: string; className?: string }) {
  return <div className={`[&>svg]:h-auto [&>svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: markup }} />;
}

export function TeksSoal({ q, nomor, total }: { q: AnyQuestion; nomor?: number; total?: number }) {
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {nomor != null && (
          <span className="rounded-xl bg-accent px-3.5 py-2 text-[15px] font-bold tracking-[-0.01em] text-white tabular">
            Soal No. {String(nomor).padStart(2, "0")}
            {total ? <span className="font-medium text-white/70"> / {total}</span> : null}
          </span>
        )}
        <ChipSubtes subtes={q.subtes} />
        <span className="rounded-lg bg-surface-2 px-2.5 py-1 text-[13px] text-ink-2">{namaModel(q.model_id)}</span>
        {isGenerated(q) && <span className="rounded-lg bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent-hover">Generator</span>}
      </div>
      <p className="max-w-[64ch] whitespace-pre-line text-[17px] leading-[1.6] md:text-[19px]">{q.teks}</p>
      {q.gambar_svg && <Svg markup={q.gambar_svg} className="mt-4 w-full min-w-[280px] max-w-md" />}
    </div>
  );
}

export function DaftarOpsi({
  q,
  opsi,
  dipilih,
  onPilih,
  reveal = false,
  disabled = false,
}: {
  q: AnyQuestion;
  opsi: Opsi[];
  dipilih: string | null;
  onPilih?: (id: string) => void;
  reveal?: boolean;
  disabled?: boolean;
}) {
  const kunci = opsiKunci(q);
  const figural = opsi.some((o) => o.svg);
  return (
    <div
      role="radiogroup"
      aria-label="Pilihan jawaban"
      className={figural ? "grid grid-cols-2 gap-2.5 sm:grid-cols-3" : "flex flex-col gap-2.5"}
    >
      {opsi.map((o, i) => {
        const pilih = dipilih === o.id;
        const isKunci = reveal && o.id === kunci;
        const salah = reveal && pilih && o.id !== kunci;
        // Bulatan LJK: kosong → terisi biru saat dipilih; hijau/merah hanya setelah pembahasan dibuka.
        let gaya = "bg-surface shadow-[0_0_0_1px_var(--line)] enabled:hover:bg-surface-3";
        let bulat = "bg-surface-2 text-ink-2 shadow-[inset_0_0_0_1.5px_#cfd5e3]";
        if (pilih && !reveal) {
          gaya = "bg-[#eef3ff] font-semibold shadow-[0_0_0_2px_var(--accent)]";
          bulat = "bg-accent text-white shadow-[0_4px_10px_-4px_rgb(36_80_230/0.7)]";
        }
        if (isKunci) {
          gaya = "bg-success-soft shadow-[0_0_0_2px_var(--success-fill)]";
          bulat = "bg-success-fill text-white";
        }
        if (salah) {
          gaya = "bg-danger-soft shadow-[0_0_0_2px_var(--danger-fill)]";
          bulat = "bg-danger-fill text-white";
        }
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={pilih}
            disabled={disabled}
            onClick={() => onPilih?.(o.id)}
            className={`flex min-h-[62px] items-center gap-4 rounded-[18px] py-2.5 pr-4 pl-3.5 text-left text-[15.5px] leading-snug disabled:cursor-default md:text-[16.5px] ${gaya} ${
              figural ? "flex-col items-start" : ""
            }`}
          >
            <span
              className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full text-[15px] font-bold transition-[background-color,color,box-shadow] duration-200 ${bulat}`}
            >
              {HURUF[i]}
            </span>
            <span className="min-w-0 flex-1">
              {o.svg ? <Svg markup={o.svg} className="w-full" /> : o.teks}
              {reveal && (q.subtes === "TKP" || isKunci || salah) && (
                <span className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold">
                  {isKunci && (
                    <span className="inline-flex items-center gap-1 text-success">
                      <Check size={15} aria-hidden /> {q.subtes === "TKP" ? "Skor tertinggi" : "Kunci"}
                    </span>
                  )}
                  {salah && (
                    <span className="inline-flex items-center gap-1 text-danger">
                      <X size={15} aria-hidden /> Pilihan Anda
                    </span>
                  )}
                  {q.subtes === "TKP" && <span className="font-medium text-muted tabular">Skor {o.skor}</span>}
                </span>
              )}
            </span>
            {pilih && !reveal && !figural && (
              <span className="hidden text-xs font-semibold text-accent sm:inline">Pilihan Anda</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

function Bagian({ judul, children }: { judul: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1.5 text-[12px] font-bold uppercase tracking-[0.06em] text-muted">{judul}</h3>
      <div className="max-w-[68ch] whitespace-pre-line text-[15.5px] leading-relaxed">{children}</div>
    </div>
  );
}

/** Pembahasan sesuai struktur §4.5. */
export function Pembahasan({ q, opsi }: { q: AnyQuestion; opsi: Opsi[] }) {
  const kartu = (
    <Link href={`/strategi#${q.model_id}`} className="text-sm font-medium text-accent underline underline-offset-2">
      Kartu strategi: {namaModel(q.model_id)}
    </Link>
  );
  if (q.subtes === "TKP") {
    const urut = [...opsi].sort((a, b) => b.skor - a.skor);
    return (
      <div className="space-y-5 rounded-[20px] bg-surface-3 p-5 shadow-[inset_0_0_0_1px_#e8ecf4]">
        <Bagian judul="Urutan skor opsi">
          <ol className="space-y-1">
            {urut.map((o) => (
              <li key={o.id} className="flex gap-2">
                <span className="w-14 shrink-0 font-semibold tabular">Skor {o.skor}</span>
                <span>
                  {HURUF[opsi.indexOf(o)]}. {o.teks}
                </span>
              </li>
            ))}
          </ol>
        </Bagian>
        <Bagian judul="Alasan & prinsip penentu">{q.pembahasan}</Bagian>
        {q.cara_cepat && <Bagian judul="Cara cepat">{q.cara_cepat}</Bagian>}
        {q.jebakan && <Bagian judul="Jebakan umum">{q.jebakan}</Bagian>}
        {kartu}
      </div>
    );
  }
  const kunci = opsi.find((o) => o.skor === 5);
  return (
    <div className="space-y-5 rounded-[20px] bg-surface-3 p-5 shadow-[inset_0_0_0_1px_#e8ecf4]">
      <Bagian judul={`Jawaban benar: ${HURUF[opsi.indexOf(kunci!)]}`}>{q.pembahasan}</Bagian>
      <Bagian judul="Cara cepat">{q.cara_cepat}</Bagian>
      {q.jebakan && <Bagian judul="Jebakan umum">{q.jebakan}</Bagian>}
      {!!q.kata_kunci?.length && (
        <Bagian judul="Kata kunci soal">
          <span className="flex flex-wrap gap-1.5">
            {q.kata_kunci.map((k) => (
              <span key={k} className="rounded-full bg-warn-soft px-2.5 py-0.5 text-sm text-warn ring-1 ring-inset ring-warn/25">
                {k}
              </span>
            ))}
          </span>
        </Bagian>
      )}
      {q.rujukan && <Bagian judul="Rujukan">{q.rujukan}</Bagian>}
      {kartu}
    </div>
  );
}

/** "Kenapa salah?" — 1 ketukan, saran sistem sudah terpilih (§4.3 N, §5). */
export function PilihPenyebab({
  q,
  nilai,
  disarankan,
  onPilih,
  opsional = false,
}: {
  q: AnyQuestion;
  nilai: PenyebabSalah | null;
  disarankan: PenyebabSalah | null;
  onPilih: (p: PenyebabSalah) => void;
  opsional?: boolean;
}) {
  const daftar = pilihanPenyebab(q.subtes, q.model_id, q.topik);
  // Jawaban lama bisa memakai penyebab dari daftar sebelumnya (mis. "Salah hitung" di soal TWK): tetap ditampilkan.
  const pilihan =
    nilai && !daftar.some((p) => p.id === nilai)
      ? [...daftar, { id: nilai, label: labelPenyebab(nilai), hint: "Pilihan lama" }]
      : daftar;
  return (
    <fieldset>
      <legend className="mb-2 text-[15px] font-semibold">
        Kenapa salah?{opsional && <span className="ml-1 font-normal text-muted">(opsional)</span>}
      </legend>
      <div className="flex flex-col gap-2">
        {pilihan.map((p) => {
          const aktif = nilai === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={aktif}
              onClick={() => onPilih(p.id)}
              className={`flex min-h-12 items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] ${
                aktif ? "bg-[#eef3ff] font-semibold text-accent-hover shadow-[0_0_0_2px_var(--accent)]" : "bg-surface shadow-[0_0_0_1px_var(--line)] hover:bg-surface-3"
              }`}
            >
              <span>
                {p.label}
                {p.hint && <span className="block text-xs font-normal text-muted">{p.hint}</span>}
              </span>
              <span className="flex items-center gap-2">
                {disarankan === p.id && (
                  <span className="rounded-full bg-warn-soft px-2 py-0.5 text-xs font-medium text-warn">Saran</span>
                )}
                {aktif && <Check size={18} aria-hidden />}
              </span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const ALASAN: { id: QuestionReport["alasan"]; label: string }[] = [
  { id: "kunci_salah", label: "Kunci salah" },
  { id: "pembahasan_tidak_jelas", label: "Pembahasan tidak jelas" },
  { id: "soal_ambigu", label: "Soal ambigu" },
  { id: "lainnya", label: "Lainnya" },
];

function cocokLaporan(r: QuestionReport, q: AnyQuestion) {
  return isGenerated(q) ? r.template_id === q.template_id && r.seed === q.seed : r.question_id === q.id;
}

/** Tombol "Laporkan soal" + penanda bila soal sudah dilaporkan (§4.3 I). */
export function LaporkanSoal({ q }: { q: AnyQuestion }) {
  const { reports } = useDb();
  const [buka, setBuka] = useState(false);
  const [alasan, setAlasan] = useState<QuestionReport["alasan"]>("kunci_salah");
  const [catatan, setCatatan] = useState("");
  const ada = reports.filter((r) => cocokLaporan(r, q) && r.status === "baru");

  function kirim() {
    store.addReport({
      id: uid(),
      ...(isGenerated(q)
        ? { template_id: q.template_id, template_versi: q.template_versi, seed: q.seed }
        : { question_id: q.id, question_versi: q.versi }),
      alasan,
      catatan: catatan.trim(),
      status: "baru",
      created_at: new Date().toISOString(),
    });
    setBuka(false);
    setCatatan("");
  }

  return (
    <div className="text-sm">
      {ada.length > 0 && (
        <p className="mb-2 inline-flex items-center gap-1.5 text-warn">
          <AlertTriangle size={15} aria-hidden /> Soal ini sudah dilaporkan ({ada.length}) dan masuk daftar perlu direvisi.
        </p>
      )}
      {!buka ? (
        <button type="button" onClick={() => setBuka(true)} className="inline-flex items-center gap-1.5 text-muted underline-offset-2 hover:underline">
          <Flag size={14} aria-hidden /> Laporkan soal
        </button>
      ) : (
        <div className="space-y-3 rounded-[20px] bg-surface p-4 shadow-card">
          <div className="flex flex-wrap gap-2">
            {ALASAN.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={alasan === a.id}
                onClick={() => setAlasan(a.id)}
                className={`min-h-9 rounded-full px-3 py-1.5 ${alasan === a.id ? "bg-accent-soft font-medium text-accent ring-1 ring-accent" : "ring-1 ring-line-strong hover:bg-surface-2"}`}
              >
                {a.label}
              </button>
            ))}
          </div>
          <textarea
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            placeholder="Catatan (opsional)"
            rows={2}
            className="w-full rounded-xl bg-surface-2/60 p-3 ring-1 ring-line placeholder:text-muted focus:bg-surface"
          />
          <div className="flex gap-2">
            <button type="button" onClick={kirim} className="min-h-10 rounded-full bg-accent px-4 font-medium text-white hover:bg-accent-hover">
              Kirim laporan
            </button>
            <button type="button" onClick={() => setBuka(false)} className="min-h-10 rounded-full px-4 ring-1 ring-line-strong hover:bg-surface-2">
              Batal
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
