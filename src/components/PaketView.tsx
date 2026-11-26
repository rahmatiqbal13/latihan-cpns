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
import { Card, H1, H2, persen } from "./ui";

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

export function DaftarPaketView() {
  const db = useDb();
  const sudah = new Set(db.answers.map((a) => a.question_id));
  const grup: { judul: string; jenis: Package["jenis"] }[] = [
    { judul: "Latihan per topik", jenis: "latihan" },
    { judul: "Tryout penuh", jenis: "tryout" },
  ];
  return (
    <div className="space-y-6">
      <H1>Paket</H1>
      {grup.map((g) => {
        const list = PAKET.filter((p) => p.jenis === g.jenis);
        return (
          <section key={g.jenis}>
            <H2>{g.judul}</H2>
            {!list.length ? (
              <p className="text-sm text-muted">Belum ada paket. Tambahkan soal di content/soal dan daftarkan di content/paket.json.</p>
            ) : (
              <ul className="space-y-2">
                {list.map((p) => {
                  const dikerjakan = p.soal_ids.filter((id) => sudah.has(id)).length;
                  const berjalan = db.attempts.find((a) => a.package_id === p.id && a.status === "berjalan");
                  return (
                    <li key={p.id}>
                      <Link
                        href={`/paket/${p.id}`}
                        data-press className="group flex items-center gap-4 rounded-2xl bg-surface p-4 shadow-card ring-1 ring-line/70 hover:ring-line-strong"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-mono font-semibold tabular ring-[1.5px] ring-foreground/30">
                          {p.nomor}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-medium">{p.nama}</span>
                          <span className="mt-0.5 block text-sm text-muted tabular">
                            {p.soal_ids.length} soal · {komposisi(p)} · {p.durasi_menit} menit
                          </span>
                          <span className="mt-0.5 block text-xs text-muted tabular">
                            {berjalan ? "Ada sesi yang belum selesai" : `${dikerjakan}/${p.soal_ids.length} soal pernah dikerjakan`}
                          </span>
                        </span>
                        <ArrowRight size={18} className="shrink-0 text-muted" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
      <p className="text-sm text-muted">
        Paket 2, 3, 5–8 dan Tryout 1–2 muncul di sini setelah file soalnya ditambahkan dan lolos <code>npm run validasi:soal</code>.
      </p>
    </div>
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
    <div className="space-y-5">
      <div>
        <Link href="/paket" className="text-sm text-muted hover:text-foreground">
          ← Paket
        </Link>
        <H1>
          Paket {p.nomor}: {p.nama}
        </H1>
      </div>

      {berjalan.length > 0 && (
        <Card className="border-warn/30 bg-warn-soft">
          <p className="mb-2 font-medium">Ada sesi yang belum selesai</p>
          <div className="flex flex-wrap gap-2">
            {berjalan.map((a) => (
              <Link key={a.id} href={pathSesi(a)} className="inline-flex min-h-10 items-center rounded-lg bg-accent px-3 text-sm font-medium text-white">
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
            <label className="mb-3 flex items-start gap-3 rounded-xl border border-line-strong bg-background p-3 text-[15px]">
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
