// Registri template generator (6 template P0, PRD §4.3 M — daftar dikunci).
import type { Template } from "./_shared";
import { template as der01 } from "./NUM-DER-01";
import { template as der03 } from "./NUM-DER-03";
import { template as der04 } from "./NUM-DER-04";
import { template as pk01 } from "./NUM-PK-01";
import { template as sc01 } from "./NUM-SC-01";
import { template as sc04 } from "./NUM-SC-04";

export const TEMPLATES: Record<string, Template> = Object.fromEntries(
  [der01, der03, der04, pk01, sc01, sc04].map((t) => [t.id, t]),
);

export type { Template };
