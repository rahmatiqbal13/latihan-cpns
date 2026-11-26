// Komponen kecil bersama. Status selalu warna + ikon + teks (PRD §5).
import Link from "next/link";
import { Check, Circle, Flag, X } from "lucide-react";
import { LABEL_STATUS, type StatusPenguasaan } from "@/lib/progres";

export function Card({
  children,
  className = "",
  flush = false,
}: {
  children: React.ReactNode;
  className?: string;
  /** Tanpa padding bawaan (mis. untuk tabel lebar). */
  flush?: boolean;
}) {
  return (
    <section
      data-reveal
      className={`rounded-2xl bg-surface shadow-card ring-1 ring-line/70 ${flush ? "" : "p-4 sm:p-5"} ${className}`}
    >
      {children}
    </section>
  );
}

/** Judul halaman. `label` = keterangan kecil di atasnya (opsional). */
export function H1({ children, label }: { children: React.ReactNode; label?: React.ReactNode }) {
  return (
    <header data-reveal className="mb-6 md:mb-8">
      {label && <p className="mb-1.5 text-[13px] font-medium text-muted">{label}</p>}
      <h1 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]">{children}</h1>
    </header>
  );
}

export function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-2 text-[13px] font-medium text-muted">
      <span className="h-px w-3 bg-line-strong" aria-hidden />
      {children}
    </h2>
  );
}

export function BtnLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      href={href}
      data-press
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-4 text-[15px] font-medium ${
        variant === "primary"
          ? "bg-accent text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-accent-hover"
          : "bg-surface ring-1 ring-line-strong hover:bg-surface-2"
      }`}
    >
      {children}
    </Link>
  );
}

export function StatusJawaban({ benar }: { benar: boolean }) {
  return benar ? (
    <span className="inline-flex items-center gap-1.5 font-semibold text-success">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success text-white">
        <Check size={14} strokeWidth={2.5} aria-hidden />
      </span>
      Benar
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 font-semibold text-danger">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-danger text-white">
        <X size={14} strokeWidth={2.5} aria-hidden />
      </span>
      Salah
    </span>
  );
}

const WARNA_STATUS: Record<StatusPenguasaan, string> = {
  dikuasai: "bg-success-soft text-success ring-success/25",
  hampir: "bg-warn-soft text-warn ring-warn/25",
  perlu_latihan: "bg-danger-soft text-danger ring-danger/25",
  belum_cukup_data: "bg-surface-2 text-muted ring-line-strong",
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
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${WARNA_STATUS[status]}`}
    >
      <Icon size={12} strokeWidth={2.5} aria-hidden />
      {LABEL_STATUS[status]}
    </span>
  );
}

export const persen = (x: number | null) => (x == null ? "–" : `${Math.round(x * 100)}%`);
export const detik = (x: number | null) => (x == null ? "–" : `${Math.round(x)} dtk`);
