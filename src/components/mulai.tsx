"use client";
// Tombol yang membuat sesi baru lalu membuka layarnya.
import { useRouter } from "next/navigation";
import { mulaiDrill, mulaiKelemahan, mulaiPaket, mulaiUlangiSalah, pathSesi } from "@/lib/sesi";
import type { Attempt } from "@/lib/types";

type Varian = "primary" | "secondary" | "small";

const GAYA: Record<Varian, string> = {
  primary:
    "min-h-11 rounded-xl bg-accent px-4 text-[15px] font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-accent-hover",
  secondary: "min-h-11 rounded-xl bg-surface px-4 text-[15px] font-medium ring-1 ring-line-strong hover:bg-surface-2",
  small: "min-h-9 rounded-lg bg-surface px-3 text-sm font-medium ring-1 ring-line-strong hover:text-accent hover:ring-accent/40",
};

function Tombol({
  buat,
  children,
  varian = "primary",
  className = "",
}: {
  buat: () => Attempt | null;
  children: React.ReactNode;
  varian?: Varian;
  className?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 ${GAYA[varian]} ${className}`}
      onClick={() => {
        const a = buat();
        if (a) router.push(pathSesi(a));
        else window.alert("Belum ada soal latihan untuk pilihan ini.");
      }}
    >
      {children}
    </button>
  );
}

export const MulaiPaket = (p: {
  paketId: string;
  mode: "belajar" | "simulasi";
  generator?: boolean;
  children: React.ReactNode;
  varian?: Varian;
  className?: string;
}) => <Tombol buat={() => mulaiPaket(p.paketId, p.mode, p.generator)} varian={p.varian} className={p.className}>{p.children}</Tombol>;

export const MulaiDrill = (p: { modelId: string; children: React.ReactNode; varian?: Varian; className?: string }) => (
  <Tombol buat={() => mulaiDrill(p.modelId)} varian={p.varian} className={p.className}>
    {p.children}
  </Tombol>
);

export const MulaiKelemahan = (p: { modelId: string; children: React.ReactNode; varian?: Varian; className?: string }) => (
  <Tombol buat={() => mulaiKelemahan(p.modelId)} varian={p.varian} className={p.className}>
    {p.children}
  </Tombol>
);

export const UlangiSalah = (p: { attemptId: string; children: React.ReactNode; varian?: Varian; className?: string }) => (
  <Tombol buat={() => mulaiUlangiSalah(p.attemptId)} varian={p.varian} className={p.className}>
    {p.children}
  </Tombol>
);
