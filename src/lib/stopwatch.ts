"use client";
// Stopwatch per soal yang berhenti saat tab tidak aktif (PRD §6.3, visibilitychange).
import { useCallback, useEffect, useRef, useState } from "react";

export function useStopwatch(key: string | number, jalan: boolean) {
  const acc = useRef(0);
  const since = useRef<number | null>(null);
  const [, tick] = useState(0);

  // Reset saat soal berganti.
  useEffect(() => {
    acc.current = 0;
    since.current = null;
  }, [key]);

  useEffect(() => {
    const mulai = () => {
      if (since.current == null && document.visibilityState === "visible") since.current = Date.now();
    };
    const henti = () => {
      if (since.current != null) {
        acc.current += Date.now() - since.current;
        since.current = null;
      }
    };
    if (!jalan) {
      henti();
      return;
    }
    mulai();
    const onVis = () => (document.visibilityState === "visible" ? mulai() : henti());
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => {
      henti();
      document.removeEventListener("visibilitychange", onVis);
      clearInterval(t);
    };
  }, [jalan, key]);

  /** Detik terkumpul (bulat). */
  const detik = useCallback(
    () => Math.round((acc.current + (since.current != null ? Date.now() - since.current : 0)) / 1000),
    [],
  );
  return detik;
}

export function formatMenitDetik(totalDetik: number): string {
  const s = Math.max(0, Math.round(totalDetik));
  const j = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const d = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return j ? `${j}:${pad(m)}:${pad(d)}` : `${pad(m)}:${pad(d)}`;
}
