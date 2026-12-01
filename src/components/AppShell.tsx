// Kerangka aplikasi: header atas (logo + navigasi segmen) dan tab bar bawah di HP (PRD §5).
// Rute simulasi berada di luar grup (app), jadi tanpa navigasi utama.
import Link from "next/link";
import { Suspense } from "react";
import { NavBawah, NavHeader, NavHeaderFallback, TautanPengaturan } from "./Nav";

/** Tanda merek: kotak navy dengan tiga bulatan LJK, satu terisi. */
export function Merek({ sub = true }: { sub?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-xl">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center gap-[3px] rounded-[11px] bg-foreground" aria-hidden>
        <span className="h-1.5 w-1.5 rounded-full shadow-[inset_0_0_0_1.5px_#fff]" />
        <span className="h-1.5 w-1.5 rounded-full bg-[#5b8cff]" />
        <span className="h-1.5 w-1.5 rounded-full shadow-[inset_0_0_0_1.5px_#fff]" />
      </span>
      <span className="flex flex-col leading-[1.1]">
        <span className="whitespace-nowrap text-[16px] font-bold tracking-[-0.02em]">Latihan SKD</span>
        {sub && <span className="whitespace-nowrap text-[11.5px] text-muted">Portal CAT mandiri</span>}
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[100dvh]">
      <a
        href="#isi"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:ring-2 focus:ring-accent"
      >
        Langsung ke isi
      </a>
      <header className="sticky top-0 z-40 border-b border-line bg-surface/[0.86] backdrop-blur-[14px]">
        <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-4 py-2.5 md:gap-5 md:px-7">
          <Merek />
          <Suspense fallback={<NavHeaderFallback />}>
            <NavHeader />
          </Suspense>
          <span className="flex-1" />
          <Suspense fallback={null}>
            <TautanPengaturan />
          </Suspense>
        </div>
      </header>

      <main id="isi" className="mx-auto w-full max-w-[1240px] px-3.5 pt-5 pb-28 md:px-7 md:pt-7 md:pb-24">
        {children}
      </main>

      <Suspense fallback={null}>
        <NavBawah />
      </Suspense>
    </div>
  );
}
