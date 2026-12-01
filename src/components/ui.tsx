// Komponen kecil bersama. Status selalu warna + ikon + teks (PRD §5).
import Link from "next/link";
import { ArrowRight, Check, Circle, Flag, X } from "lucide-react";
import { LABEL_STATUS, type StatusPenguasaan } from "@/lib/progres";

/** Kartu putih bercincin tipis (radius 28px). `flush` = tanpa padding bawaan. */
export function Card({
  children,
  className = "",
  flush = false,
  inti = "",
}: {
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
  /** Kelas tambahan (kompatibilitas lama; digabung ke kartu). */
  inti?: string;
}) {
  return (
    <section
      data-reveal
      className={`relative rounded-[28px] bg-surface shadow-card ${flush ? "" : "p-5 sm:p-6"} ${className} ${inti}`}
    >
      {children}
    </section>
  );
}

/** Label kecil berbentuk pil di atas judul. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-accent-soft px-3 py-1 text-[12.5px] font-semibold text-accent-hover">
      {children}
    </span>
  );
}

/** Judul halaman. `<em>` di dalam judul tampil sebagai aksen serif miring. */
export function H1({ children, label, sub }: { children: React.ReactNode; label?: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <header data-reveal className="mb-6 md:mb-8">
      {label && (
        <div className="mb-3">
          <Eyebrow>{label}</Eyebrow>
        </div>
      )}
      <h1 className="text-[30px] font-bold leading-[1.05] tracking-[-0.035em] md:text-[40px] [&_em]:text-accent">{children}</h1>
      {sub && <p className="mt-2.5 max-w-[58ch] text-[15px] leading-relaxed text-muted">{sub}</p>}
    </header>
  );
}

export function H2({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-[18px] font-bold tracking-[-0.015em]">{children}</h2>;
}

/** Gaya per subtes: garis/isi, latar lembut, tinta. */
export const WARNA_SUBTES = {
  TWK: { isi: "bg-twk", lembut: "bg-twk-soft", tinta: "text-twk-ink", var: "var(--twk)" },
  TIU: { isi: "bg-tiu", lembut: "bg-tiu-soft", tinta: "text-tiu-ink", var: "var(--tiu)" },
  TKP: { isi: "bg-tkp", lembut: "bg-tkp-soft", tinta: "text-tkp-ink", var: "var(--tkp)" },
} as const;

/** Chip subtes berwarna. */
export function ChipSubtes({ subtes, children }: { subtes: string; children?: React.ReactNode }) {
  const w = WARNA_SUBTES[subtes as keyof typeof WARNA_SUBTES];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-lg px-2.5 py-1 text-[12.5px] font-bold ${
        w ? `${w.lembut} ${w.tinta}` : "bg-surface-2 text-ink-2"
      }`}
    >
      {children ?? subtes}
    </span>
  );
}

/** Ikon panah di dalam lingkaran sendiri (button-in-button). */
export function PanahTombol({ terang = true }: { terang?: boolean }) {
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform duration-300 ease-spring group-hover:translate-x-0.5 group-hover:-translate-y-px group-hover:scale-105 ${
        terang ? "bg-white/20" : "bg-accent text-white"
      }`}
      aria-hidden
    >
      <ArrowRight size={16} strokeWidth={2.2} />
    </span>
  );
}

export const GAYA_TOMBOL = {
  primary:
    "group inline-flex min-h-12 items-center justify-between gap-3 rounded-full bg-accent py-1.5 pr-1.5 pl-5 text-[15px] font-bold text-white shadow-[0_12px_24px_-12px_rgb(36_80_230/0.8)] hover:bg-accent-hover",
  secondary:
    "group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-surface px-5 text-[15px] font-semibold text-foreground shadow-[inset_0_0_0_1px_var(--line)] hover:bg-surface-3",
  inverse:
    "group inline-flex min-h-12 items-center justify-between gap-3 rounded-full bg-white py-1.5 pr-1.5 pl-5 text-[15px] font-bold text-accent-hover shadow-[0_12px_30px_-12px_rgb(0_0_0/0.5)] hover:bg-white",
  ghostInverse:
    "group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-white/10 px-5 text-[15px] font-medium text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.22)] hover:bg-white/[0.18]",
  small:
    "group inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-semibold shadow-[inset_0_0_0_1px_var(--line)] hover:text-accent hover:shadow-[inset_0_0_0_1px_var(--accent)]",
} as const;

export function BtnLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "inverse" | "ghostInverse";
}) {
  return (
    <Link href={href} data-press className={GAYA_TOMBOL[variant]}>
      {variant === "primary" || variant === "inverse" ? (
        <>
          <span>{children}</span>
          <PanahTombol terang={variant === "primary"} />
        </>
      ) : (
        children
      )}
    </Link>
  );
}

export function StatusJawaban({ benar }: { benar: boolean }) {
  return benar ? (
    <span className="inline-flex items-center gap-1.5 font-semibold text-success">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success-fill text-white">
        <Check size={14} strokeWidth={2.5} aria-hidden />
      </span>
      Benar
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 font-semibold text-danger">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-danger-fill text-white">
        <X size={14} strokeWidth={2.5} aria-hidden />
      </span>
      Salah
    </span>
  );
}

const WARNA_STATUS: Record<StatusPenguasaan, string> = {
  dikuasai: "bg-success-soft text-success ring-transparent",
  hampir: "bg-accent-soft text-accent-hover ring-transparent",
  perlu_latihan: "bg-danger-soft text-danger ring-transparent",
  belum_cukup_data: "bg-surface-2 text-muted ring-transparent",
};
const IKON_STATUS: Record<StatusPenguasaan, React.ElementType> = {
  dikuasai: Check,
  hampir: Flag,
  perlu_latihan: X,
  belum_cukup_data: Circle,
};

export function BadgePenguasaan({ status }: { status: StatusPenguasaan }) {
  const Icon = IKON_STATUS[status];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${WARNA_STATUS[status]}`}
    >
      <Icon size={12} strokeWidth={2.5} aria-hidden />
      {LABEL_STATUS[status]}
    </span>
  );
}

export const persen = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
export const detik = (x: number | null) => (x == null ? "–" : `${Math.round(x)} dtk`);
