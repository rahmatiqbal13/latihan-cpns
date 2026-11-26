"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, Home, Lightbulb, Settings } from "lucide-react";

const MENU = [
  { href: "/", label: "Beranda", icon: Home },
  { href: "/paket", label: "Paket", icon: BookOpen },
  { href: "/progres", label: "Progres", icon: BarChart3 },
  { href: "/strategi", label: "Strategi", icon: Lightbulb },
];

const isAktif = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

function Sidebar({ path }: { path: string }) {
  const kelas = (href: string) =>
    `group relative flex min-h-10 items-center gap-3 rounded-xl px-3 text-[14.5px] ${
      isAktif(path, href)
        ? "bg-surface font-medium text-foreground shadow-card ring-1 ring-line/70"
        : "text-muted hover:bg-surface/60 hover:text-foreground"
    }`;
  const ikon = (href: string) => (isAktif(path, href) ? "text-accent" : "text-muted group-hover:text-foreground");
  return (
    <>
      <nav className="flex flex-col gap-1" aria-label="Menu utama">
        {MENU.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={isAktif(path, href) ? "page" : undefined} className={kelas(href)}>
            <Icon size={17} strokeWidth={1.75} className={ikon(href)} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <Link
        href="/pengaturan"
        aria-current={isAktif(path, "/pengaturan") ? "page" : undefined}
        className={`mt-auto ${kelas("/pengaturan")}`}
      >
        <Settings size={17} strokeWidth={1.75} className={ikon("/pengaturan")} aria-hidden />
        Pengaturan
      </Link>
    </>
  );
}

export function NavSidebar() {
  return <Sidebar path={usePathname()} />;
}
export function NavSidebarFallback() {
  return <Sidebar path="" />;
}

export function NavBawah() {
  const path = usePathname();
  // Sesi belajar di HP: bottom nav diganti tombol aksi sesi.
  if (path.startsWith("/belajar/")) return null;
  return (
    <nav
      aria-label="Menu utama"
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      {MENU.map(({ href, label, icon: Icon }) => {
        const aktif = isAktif(path, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={aktif ? "page" : undefined}
            className={`flex h-16 flex-col items-center justify-center gap-1 text-[11.5px] ${aktif ? "font-semibold text-accent" : "text-muted"}`}
          >
            <span className={`flex h-7 w-12 items-center justify-center rounded-full ${aktif ? "bg-accent-soft" : ""}`}>
              <Icon size={19} strokeWidth={aktif ? 2 : 1.75} aria-hidden />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
