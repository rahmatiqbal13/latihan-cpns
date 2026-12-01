"use client";
// Animasi masuk & transisi kecil berbasis GSAP. Semua dihormati prefers-reduced-motion.
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const EASE = "power3.out";

/**
 * Anak bertanda [data-reveal] muncul berurutan (stagger) saat komponen dipasang.
 * Dipicu ScrollTrigger saat elemen masuk layar; tanpa scroll-jacking.
 */
export function Reveal({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  as?: "div" | "section" | "ul";
}) {
  const ref = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      // Tidak semua halaman punya elemen [data-reveal]; lewati agar GSAP tidak memberi peringatan.
      const targets = ref.current?.querySelectorAll("[data-reveal]");
      if (!targets?.length) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Masuk saat terlihat: naik pelan + blur memudar, dikumpulkan per batch agar stagger rapi.
        const els = Array.from(targets) as HTMLElement[];
        gsap.set(els, { y: 28, autoAlpha: 0, filter: "blur(8px)" });
        ScrollTrigger.batch(els, {
          start: "top 94%",
          once: true,
          onEnter: (batch) =>
            gsap.to(batch, {
              y: 0,
              autoAlpha: 1,
              filter: "blur(0px)",
              duration: 0.9,
              ease: "expo.out",
              stagger: 0.08,
              clearProps: "transform,filter,opacity,visibility",
            }),
        });
      });
      return () => mm.revert();
    },
    { scope: ref },
  );
  return (
    <Tag ref={ref as React.Ref<never>} className={className}>
      {children}
    </Tag>
  );
}

/** Ganti konten dengan transisi pendek setiap `k` berubah (mis. pindah soal). */
export function SwapIn({ k, children, className = "" }: { k: string | number; children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const pertama = useRef(true);
  useGSAP(
    () => {
      if (pertama.current) {
        pertama.current = false;
        return;
      }
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ref.current!.children,
          { y: 8, autoAlpha: 0 },
          { y: 0, autoAlpha: 1, duration: 0.32, ease: EASE, stagger: 0.04, clearProps: "transform,opacity,visibility" },
        );
      });
      return () => mm.revert();
    },
    { dependencies: [k], scope: ref },
  );
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** Batang progres yang bergerak dengan transform (bukan width). */
export function Progres({ nilai, className = "", label }: { nilai: number; className?: string; label?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const v = Math.max(0, Math.min(1, nilai));
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(bar.current, { scaleX: v, duration: 0.6, ease: EASE });
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(bar.current, { scaleX: v });
      });
      return () => mm.revert();
    },
    { dependencies: [v] },
  );
  return (
    <div
      className={`h-1.5 overflow-hidden rounded-full bg-line ${className}`}
      role={label ? "progressbar" : undefined}
      aria-label={label}
      aria-valuemin={label ? 0 : undefined}
      aria-valuemax={label ? 100 : undefined}
      aria-valuenow={label ? Math.round(v * 100) : undefined}
      aria-hidden={label ? undefined : true}
    >
      <div ref={bar} className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${v})` }} />
    </div>
  );
}

/** Angka yang menghitung naik saat pertama tampil (skor, persentase). */
export function Hitung({ ke, akhiran = "", className = "" }: { ke: number; akhiran?: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const o = { n: 0 };
        gsap.to(o, {
          n: ke,
          duration: 0.9,
          ease: "power2.out",
          onUpdate: () => {
            if (ref.current) ref.current.textContent = `${Math.round(o.n)}${akhiran}`;
          },
        });
      });
      return () => mm.revert();
    },
    { dependencies: [ke], scope: ref },
  );
  return (
    <span ref={ref} className={`tabular ${className}`}>
      {Math.round(ke)}
      {akhiran}
    </span>
  );
}
