"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, Home, Lightbulb, Settings } from "lucide-react";

const MENU = [
  { href: "/", label: "Beranda", icon: Home },
  { href: "/paket", label: "Bank Soal", icon: BookOpen },
  { href: "/strategi", label: "Strategi", icon: Lightbulb },
  { href: "/progres", label: "Progres", icon: BarChart3 },
];

const isAktif = (path: string, href: string) =>
  href === "/" ? path === "/" || path.startsWith("/hasil") || path.startsWith("/belajar") : path.startsWith(href);

/** Navigasi segmen di header (md ke atas). */
function Segmen({ path }: { path: string }) {
  return (
    <nav aria-label="Menu utama" className="hidden gap-0.5 rounded-[14px] bg-[#eef1f7] p-1 md:flex">
      {MENU.map(({ href, label }) => {
        const aktif = isAktif(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={aktif ? "page" : undefined}
            className={`flex min-h-9 items-center whitespace-nowrap rounded-[10px] px-4 text-[14px] transition-[background-color,color,box-shadow] duration-200 ${
              aktif ? "bg-surface font-bold text-accent-hover shadow-[0_1px_2px_rgb(11_21_51/0.08),0_0_0_1px_var(--line)]" : "font-medium text-ink-2 hover:text-foreground"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function NavHeader() {
  return <Segmen path={usePathname()} />;
}
export function NavHeaderFallback() {
  return <Segmen path="" />;
}

export function TautanPengaturan() {
  const aktif = usePathname().startsWith("/pengaturan");
  return (
    <Link
      href="/pengaturan"
      aria-label="Pengaturan"
      aria-current={aktif ? "page" : undefined}
      className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-200 ${
        aktif ? "bg-accent-soft text-accent-hover" : "bg-[#eef1f7] text-ink-2 hover:bg-line"
      }`}
    >
      <Settings size={18} aria-hidden />
    </Link>
  );
}

export function NavBawah() {
  const path = usePathname();
  // Sesi belajar di HP: bottom nav diganti tombol aksi sesi.
  if (path.startsWith("/belajar/")) return null;
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur-xl md:hidden"
    >
      <ul className="grid grid-cols-4">
        {MENU.map(({ href, label, icon: Icon }) => {
          const aktif = isAktif(path, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-1 text-[11.5px] ${
                  aktif ? "font-bold text-accent-hover" : "font-medium text-muted"
                }`}
              >
                <span
                  className={`flex h-[26px] w-10 items-center justify-center rounded-full transition-colors duration-200 ${aktif ? "bg-accent-soft" : ""}`}
                >
                  <Icon size={17} aria-hidden />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
