// Kerangka aplikasi: sidebar (desktop) + bottom navigation (HP), PRD §5.
// Rute simulasi berada di luar grup (app), jadi tanpa navigasi utama.
// Lebar sidebar tetap w-56: BelajarView memakai md:left-56 untuk bar bawahnya.
import Link from "next/link";
import { Suspense } from "react";
import { NavBawah, NavSidebar, NavSidebarFallback } from "./Nav";

export function Merek() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-lg px-3 py-1">
      {/* Tanda: tiga bulatan LJK, satu terisi */}
      <span className="flex gap-[3px]" aria-hidden>
        <span className="h-2.5 w-2.5 rounded-full ring-[1.5px] ring-foreground/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-accent" />
        <span className="h-2.5 w-2.5 rounded-full ring-[1.5px] ring-foreground/70" />
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.01em]">
        Latihan SKD
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="md:flex md:min-h-[100dvh]">
      <aside className="hidden md:sticky md:top-0 md:flex md:h-[100dvh] md:w-56 md:shrink-0 md:flex-col md:border-r md:border-line md:px-3 md:py-6">
        <div className="pb-8">
          <Merek />
        </div>
        <Suspense fallback={<NavSidebarFallback />}>
          <NavSidebar />
        </Suspense>
      </aside>

      <main className="mx-auto w-full max-w-3xl px-4 pt-6 pb-28 md:px-10 md:pt-12 md:pb-16">
        <div className="mb-6 md:hidden">
          <Merek />
        </div>
        {children}
      </main>

      <Suspense fallback={null}>
        <NavBawah />
      </Suspense>
    </div>
  );
}
