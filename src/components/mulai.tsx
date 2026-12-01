"use client";
// Tombol yang membuat sesi baru lalu membuka layarnya.
import { useRouter } from "next/navigation";
import { mulaiDrill, mulaiKelemahan, mulaiPaket, mulaiUlangiSalah, pathSesi } from "@/lib/sesi";
import type { Attempt } from "@/lib/types";
import { GAYA_TOMBOL, PanahTombol } from "./ui";

type Varian = keyof typeof GAYA_TOMBOL;

const GAYA: Record<Varian, string> = GAYA_TOMBOL;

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
      className={`${GAYA[varian]} ${className}`}
      onClick={() => {
        const a = buat();
        if (a) router.push(pathSesi(a));
        else window.alert("Belum ada soal latihan untuk pilihan ini.");
      }}
    >
      {varian === "primary" || varian === "inverse" ? (
        <>
          <span className="text-left">{children}</span>
          <PanahTombol terang={varian === "primary"} />
        </>
      ) : (
        children
      )}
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
