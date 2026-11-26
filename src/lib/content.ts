// Pemuat konten statis dari /content (dibundel ke klien).
import modelsJson from "@content/model-soal.json";
import paketJson from "@content/paket.json";
import blueprintJson from "@content/blueprint.json";
import { FILE_SOAL } from "@content/soal";
import { TEMPLATES } from "@content/templates";
import type { ModelSoal, Package, Question, Subtes } from "./types";

export const MODELS = modelsJson as ModelSoal[];
export const MODEL_BY_ID = new Map(MODELS.map((m) => [m.id, m]));
export const PAKET = (paketJson as Package[]).sort((a, b) => a.nomor - b.nomor);
export const BLUEPRINT = blueprintJson as {
  alokasi_waktu_ideal: Record<Subtes, number>;
};

export const SOAL: Question[] = Object.values(FILE_SOAL).flat() as Question[];
export const SOAL_BY_ID = new Map(SOAL.map((q) => [q.id, q]));

export function soalPaket(paketId: string): Question[] {
  const p = PAKET.find((x) => x.id === paketId);
  return p ? p.soal_ids.map((id) => SOAL_BY_ID.get(id)!).filter(Boolean) : [];
}

export function punyaGenerator(modelId: string): boolean {
  return modelId in TEMPLATES;
}

export function namaModel(id: string): string {
  return MODEL_BY_ID.get(id)?.nama ?? id;
}
