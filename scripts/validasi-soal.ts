// npm run validasi:soal — validasi seluruh konten di /content (PRD §4.3 J, §6.4)
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { BlueprintZ, ModelSoalZ, PackageZ, SoalFileZ } from "../src/lib/schema";
import { validasiSemua } from "../src/lib/validasi";

const root = path.resolve(__dirname, "../content");
const baca = (f: string) => JSON.parse(readFileSync(path.join(root, f), "utf8"));
const errors: string[] = [];

function parse<T>(label: string, schema: z.ZodType<T>, data: unknown): T | null {
  const r = schema.safeParse(data);
  if (r.success) return r.data;
  for (const iss of r.error.issues) {
    const p = iss.path;
    // Untuk file soal, sebut id soal agar mudah dicari.
    const id = Array.isArray(data) && typeof p[0] === "number" ? (data[p[0]] as { id?: string })?.id : undefined;
    errors.push(`${label}${id ? ` ${id}` : ""} [${p.join(".")}]: ${iss.message}`);
  }
  return null;
}

const models = parse("model-soal.json", z.array(ModelSoalZ), baca("model-soal.json")) ?? [];
const paket = parse("paket.json", z.array(PackageZ), baca("paket.json")) ?? [];
const blueprint = parse("blueprint.json", BlueprintZ, baca("blueprint.json"));
const soal = readdirSync(path.join(root, "soal"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => ({ file: f, items: parse(`soal/${f}`, SoalFileZ, baca(`soal/${f}`)) ?? [] }));

// Setiap file .json harus terdaftar di content/soal/index.ts agar dimuat aplikasi.
const indexTs = readFileSync(path.join(root, "soal/index.ts"), "utf8");
for (const { file } of soal) if (!indexTs.includes(`"${file}"`)) errors.push(`soal/${file}: belum didaftarkan di content/soal/index.ts`);

if (blueprint) {
  const r = validasiSemua({ models, soal, paket, blueprint });
  errors.push(...r.errors);
  for (const w of r.warnings) console.warn(`⚠ ${w}`);
}

const total = soal.reduce((n, s) => n + s.items.length, 0);
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  console.error(`\n${errors.length} error. Konten ditolak.`);
  process.exit(1);
}
console.log(`✓ ${total} soal, ${models.length} model, ${paket.length} paket lolos validasi.`);
