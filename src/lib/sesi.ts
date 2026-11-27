// Mesin sesi: membuat, melanjutkan, dan menyelesaikan Attempt (PRD §4.1, §4.3 B–F, §6.3).
// Fungsi pembuat sesi membaca riwayat dari store; fungsi lain murni.
import { TEMPLATES } from "@content/templates";
import { PAKET, SOAL, SOAL_BY_ID, punyaGenerator, namaModel } from "./content";
import { seedsDrill } from "./drill";
import { randomSeed, shuffle } from "./rng";
import { hitungSkor, isBenar, skorJawaban } from "./scoring";
import { store, uid } from "./store";
import type { AnyQuestion, Attempt, AttemptAnswer, ItemRef, Mode, Settings, Subtes } from "./types";
import { isGenerated } from "./types";

export const URUTAN_SUBTES: Subtes[] = ["TWK", "TIU", "TKP"];
export const UKURAN_DRILL = 10;

// ---------- Resolusi soal ----------

const cacheGen = new Map<string, AnyQuestion>();

export function soalDariItem(it: ItemRef): AnyQuestion | null {
  if (it.sumber === "bank") return SOAL_BY_ID.get(it.question_id) ?? null;
  const key = `${it.template_id}#${it.seed}`;
  let q = cacheGen.get(key);
  if (!q) {
    const t = TEMPLATES[it.template_id];
    if (!t) return null;
    q = t.generate(it.seed);
    cacheGen.set(key, q);
  }
  return q;
}

export function soalDariJawaban(a: AttemptAnswer): AnyQuestion | null {
  if (a.sumber_soal === "generator" && a.template_id != null && a.seed != null)
    return soalDariItem({ sumber: "generator", template_id: a.template_id, seed: a.seed });
  return a.question_id ? (SOAL_BY_ID.get(a.question_id) ?? null) : null;
}

/** Opsi dalam urutan yang ditampilkan ke pengguna. */
export function opsiTampil(q: AnyQuestion, urutan: string[] | undefined) {
  if (!urutan?.length) return q.opsi;
  const m = new Map(q.opsi.map((o) => [o.id, o]));
  return urutan.map((id) => m.get(id)!).filter(Boolean);
}

export const pathSesi = (a: Pick<Attempt, "id" | "mode" | "status">) =>
  a.status === "selesai" ? `/hasil/${a.id}` : a.mode === "simulasi" ? `/simulasi/${a.id}` : `/belajar/${a.id}`;

// ---------- Pembuatan sesi ----------

function acakOpsi(q: AnyQuestion, sebelumnya?: string[]): string[] {
  const ids = q.opsi.map((o) => o.id);
  // Usahakan berbeda dari urutan terakhir yang pernah dilihat (anti-hafalan §4.3 E).
  for (let i = 0; i < 5; i++) {
    const u = shuffle(Math.random, ids);
    if (!sebelumnya || u.join() !== sebelumnya.join()) return u;
  }
  return shuffle(Math.random, ids);
}

function buatAttempt(f: {
  mode: Mode;
  judul: string;
  items: ItemRef[];
  package_id?: string | null;
  model_id_drill?: string | null;
  durasiMenit?: number;
}): Attempt {
  const { answers } = store.get();
  const terakhir = new Map<string, string[]>();
  for (const a of answers) if (a.question_id) terakhir.set(a.question_id, a.urutan_opsi_ditampilkan);
  const sudah = new Set(answers.map((a) => a.question_id).filter(Boolean));

  const items = f.items.filter((it) => soalDariItem(it));
  const now = new Date();
  const attempt: Attempt = {
    id: uid(),
    package_id: f.package_id ?? null,
    model_id_drill: f.model_id_drill ?? null,
    mode: f.mode,
    judul: f.judul,
    mulai_at: now.toISOString(),
    selesai_at: null,
    batas_waktu_at: f.durasiMenit ? new Date(now.getTime() + f.durasiMenit * 60_000).toISOString() : null,
    skor_twk: null,
    skor_tiu: null,
    skor_tkp: null,
    status: "berjalan",
    items,
    urutan_opsi: items.map((it) =>
      acakOpsi(soalDariItem(it)!, it.sumber === "bank" ? terakhir.get(it.question_id) : undefined),
    ),
    baru: items.map((it) => it.sumber === "generator" || !sudah.has(it.question_id)),
  };
  store.upsertAttempt(attempt);
  if (f.mode === "simulasi") store.upsertAnswers(items.map((_, i) => jawabanKosong(attempt, i)));
  return attempt;
}

const bank = (id: string): ItemRef => ({ sumber: "bank", question_id: id });
const gen = (template_id: string, seed = randomSeed()): ItemRef => ({ sumber: "generator", template_id, seed });

/** Semua soal paket-4 (atau paket lain) sudah pernah dikerjakan → default generator aktif. */
export function semuaPernahDikerjakan(paketId: string): boolean {
  const p = PAKET.find((x) => x.id === paketId);
  if (!p) return false;
  const sudah = new Set(store.get().answers.map((a) => a.question_id));
  return p.soal_ids.every((id) => sudah.has(id));
}

export function paketPunyaGenerator(paketId: string): boolean {
  const p = PAKET.find((x) => x.id === paketId);
  return !!p?.soal_ids.some((id) => punyaGenerator(SOAL_BY_ID.get(id)?.model_id ?? ""));
}

export function mulaiPaket(paketId: string, mode: "belajar" | "simulasi", pakaiGenerator = false): Attempt {
  const p = PAKET.find((x) => x.id === paketId);
  if (!p) throw new Error(`Paket tidak dikenal: ${paketId}`);
  let items: ItemRef[];
  if (p.jenis === "tryout") {
    // Tryout tetap urut per subtes seperti SKD.
    items = URUTAN_SUBTES.flatMap((s) => p.soal_ids.filter((id) => SOAL_BY_ID.get(id)?.subtes === s)).map(bank);
  } else {
    const sudah = new Set(store.get().answers.map((a) => a.question_id));
    items = shuffle(Math.random, p.soal_ids).map((id) => {
      const m = SOAL_BY_ID.get(id)?.model_id ?? "";
      // Soal yang sudah pernah dikerjakan diganti soal generator dari model yang sama.
      return pakaiGenerator && sudah.has(id) && punyaGenerator(m) ? gen(m) : bank(id);
    });
  }
  return buatAttempt({
    mode,
    judul: p.nama,
    items,
    package_id: p.id,
    durasiMenit: mode === "simulasi" ? p.durasi_menit : undefined,
  });
}

export function mulaiDrill(modelId: string, n = UKURAN_DRILL): Attempt {
  const seeds = seedsDrill(modelId, n, randomSeed());
  return buatAttempt({
    mode: "drill",
    judul: `Drill: ${namaModel(modelId)}`,
    items: seeds.map((s) => gen(modelId, s)),
    model_id_drill: modelId,
  });
}

/** Id soal yang hanya boleh muncul di tryout (tidak boleh dipakai latihan). */
function soalTryout(): Set<string> {
  return new Set(PAKET.filter((p) => p.jenis === "tryout").flatMap((p) => p.soal_ids));
}

/**
 * Latihan Kelemahan untuk satu model soal (§4.3 F): generator bila ada,
 * jika tidak 10–20 soal bank, mendahulukan yang belum pernah dikerjakan.
 */
export function itemsKelemahan(modelId: string, answers: AttemptAnswer[]): ItemRef[] {
  if (punyaGenerator(modelId)) return seedsDrill(modelId, UKURAN_DRILL, randomSeed()).map((s) => gen(modelId, s));
  const tryout = soalTryout();
  const kandidat = SOAL.filter((q) => q.model_id === modelId && !tryout.has(q.id));
  const riwayat = new Map<string, { n: number; benar: number }>();
  for (const a of answers) {
    if (!a.question_id) continue;
    const r = riwayat.get(a.question_id) ?? { n: 0, benar: 0 };
    r.n++;
    if (a.benar) r.benar++;
    riwayat.set(a.question_id, r);
  }
  const belum = shuffle(Math.random, kandidat.filter((q) => !riwayat.has(q.id)));
  const pernah = kandidat
    .filter((q) => riwayat.has(q.id))
    .sort((x, y) => {
      const rx = riwayat.get(x.id)!, ry = riwayat.get(y.id)!;
      return rx.benar / rx.n - ry.benar / ry.n;
    });
  return [...belum, ...pernah].slice(0, 20).map((q) => bank(q.id));
}

export function mulaiKelemahan(modelId: string): Attempt | null {
  const items = itemsKelemahan(modelId, store.get().answers);
  if (!items.length) return null;
  return buatAttempt({
    mode: punyaGenerator(modelId) ? "drill" : "kelemahan",
    judul: `Latihan kelemahan: ${namaModel(modelId)}`,
    items,
    model_id_drill: modelId,
  });
}

/** "Ulangi soal yang salah": soal bank yang sama; soal generator diganti angka baru dari template yang sama. */
export function mulaiUlangiSalah(attemptId: string): Attempt | null {
  const a = store.attempt(attemptId);
  if (!a) return null;
  const salah = store
    .answersOf(attemptId)
    .filter((x) => !x.benar)
    .sort((x, y) => x.nomor - y.nomor);
  if (!salah.length) return null;
  const items = salah.map((x) =>
    x.sumber_soal === "generator" && x.template_id ? gen(x.template_id) : bank(x.question_id!),
  );
  return buatAttempt({ mode: "kelemahan", judul: `Ulangi soal salah: ${a.judul}`, items, package_id: a.package_id });
}

// ---------- Jawaban ----------

export function jawabanKosong(a: Attempt, i: number): AttemptAnswer {
  const it = a.items[i];
  const q = soalDariItem(it)!;
  return {
    id: `${a.id}:${i}`,
    attempt_id: a.id,
    nomor: i,
    sumber_soal: it.sumber,
    ...(isGenerated(q)
      ? { template_id: q.template_id, template_versi: q.template_versi, seed: q.seed }
      : { question_id: q.id, question_versi: q.versi }),
    model_id: q.model_id,
    subtes: q.subtes,
    topik: q.topik,
    opsi_dipilih_id: null,
    skor: 0,
    benar: false,
    urutan_opsi_ditampilkan: a.urutan_opsi[i] ?? q.opsi.map((o) => o.id),
    keyakinan: null,
    ditandai_ragu: false,
    waktu_detik: 0,
    waktu_target_detik: q.waktu_target_detik,
    jumlah_kunjungan: 0,
    pertama_dibuka_at: null,
    terakhir_diubah_at: null,
    penyebab_salah: null,
    penyebab_disarankan: null,
    pertama_kali: a.baru[i] ?? true,
    dijawab_at: null,
  };
}

/** Tetapkan opsi dipilih dan hitung ulang skor/benar. */
export function pilihOpsi(ans: AttemptAnswer, q: AnyQuestion, opsiId: string | null, now = new Date()): AttemptAnswer {
  return {
    ...ans,
    opsi_dipilih_id: opsiId,
    skor: skorJawaban(q, opsiId),
    benar: isBenar(q, opsiId),
    terakhir_diubah_at: now.toISOString(),
  };
}

// ---------- Penyelesaian ----------

export function skorAttempt(answers: AttemptAnswer[], settings: Settings) {
  const items = answers
    .map((a) => ({ q: soalDariJawaban(a), opsiId: a.opsi_dipilih_id }))
    .filter((x): x is { q: AnyQuestion; opsiId: string | null } => !!x.q);
  return hitungSkor(items, settings);
}

export function selesaikan(attemptId: string): Attempt | null {
  const a = store.attempt(attemptId);
  if (!a) return null;
  if (a.status === "selesai") return a;
  // Simulasi yang dikumpulkan setelah batas waktu (mis. tab ditutup) dicatat selesai pada batasnya,
  // agar jawaban kosongnya tidak tercatat di hari aplikasi dibuka lagi.
  const t = Date.now();
  const batas = a.batas_waktu_at ? new Date(a.batas_waktu_at).getTime() : Infinity;
  const now = new Date(Math.min(t, batas)).toISOString();
  const db = store.get();
  const ans = store.answersOf(a.id);
  if (a.mode === "simulasi") {
    // Semua soal (termasuk kosong) dicatat; tanggal jawaban = terakhir diubah, atau saat selesai.
    store.upsertAnswers(ans.map((x) => ({ ...x, dijawab_at: x.terakhir_diubah_at ?? now })));
  }
  const s = skorAttempt(store.answersOf(a.id), db.settings);
  const per = Object.fromEntries(s.per.map((p) => [p.subtes, p.skor])) as Record<Subtes, number>;
  const done: Attempt = {
    ...a,
    status: "selesai",
    selesai_at: now,
    skor_twk: per.TWK,
    skor_tiu: per.TIU,
    skor_tkp: per.TKP,
  };
  store.upsertAttempt(done);
  return done;
}

/** Selesaikan simulasi yang batas waktunya sudah lewat tapi belum dikumpulkan. */
export function selesaikanKedaluwarsa(kecuali?: string): number {
  const t = Date.now();
  const lewat = store
    .get()
    .attempts.filter(
      (a) => a.mode === "simulasi" && a.status === "berjalan" && a.id !== kecuali &&
        a.batas_waktu_at && new Date(a.batas_waktu_at).getTime() <= t,
    );
  for (const a of lewat) selesaikan(a.id);
  return lewat.length;
}

// ---------- Kueri riwayat ----------

/** Jawaban yang dihitung di Progres: jawaban simulasi hanya dari sesi yang sudah selesai. */
export function jawabanTerhitung(attempts: Attempt[], answers: AttemptAnswer[]): AttemptAnswer[] {
  const simBerjalan = new Set(attempts.filter((a) => a.mode === "simulasi" && a.status !== "selesai").map((a) => a.id));
  return answers.filter((a) => !simBerjalan.has(a.attempt_id) && (a.opsi_dipilih_id != null || a.dijawab_at));
}

export function sesiBerjalanTerakhir(attempts: Attempt[]): Attempt | undefined {
  return attempts
    .filter((a) => a.status === "berjalan")
    .sort((a, b) => b.mulai_at.localeCompare(a.mulai_at))[0];
}

export function isTryout(a: Attempt): boolean {
  return PAKET.find((p) => p.id === a.package_id)?.jenis === "tryout";
}
