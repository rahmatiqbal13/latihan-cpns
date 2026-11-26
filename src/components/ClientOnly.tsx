"use client";
// Data latihan ada di localStorage, jadi layar dirender hanya di browser.
// Pola dari docs Next 16 (guides/single-page-applications): use(browser()) di bawah <Suspense>.
import { Suspense, use } from "react";
import { browser } from "react-dom";
import { Reveal } from "@/lib/motion";

function Gate({ children }: { children: React.ReactNode }) {
  use(browser("Data latihan disimpan di localStorage perangkat ini."));
  return children;
}

export function Memuat() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Memuat">
      <div className="h-3 w-28 rounded-full bg-line" />
      <div className="h-8 w-56 rounded-lg bg-line" />
      <div className="mt-6 h-40 rounded-2xl bg-line/60" />
      <div className="grid gap-4 md:grid-cols-5">
        <div className="h-28 rounded-2xl bg-line/60 md:col-span-2" />
        <div className="h-28 rounded-2xl bg-line/60 md:col-span-3" />
      </div>
    </div>
  );
}

export function ClientOnly({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<Memuat />}>
      <Gate>
        <Reveal>{children}</Reveal>
      </Gate>
    </Suspense>
  );
}
