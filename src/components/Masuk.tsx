"use client";
// Layar masuk (Fase 1). Satu akun dibuat manual di Supabase Auth; tidak ada pendaftaran.
import { useState } from "react";
import { masuk } from "@/lib/sync";
import { Card, H1 } from "./ui";

export function Masuk() {
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [proses, setProses] = useState(false);

  return (
    <div className="mx-auto max-w-sm px-4 py-10">
      <H1 label="Latihan SKD">Masuk</H1>
      <Card>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setProses(true);
            setGalat(await masuk(email.trim(), sandi));
            setProses(false);
          }}
        >
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Email</span>
            <input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-11 w-full rounded-xl bg-surface-3 px-3 shadow-[inset_0_0_0_1px_var(--line)]"
            />
          </label>
          <label className="block text-sm">
            <span className="mb-1 block font-medium">Kata sandi</span>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={sandi}
              onChange={(e) => setSandi(e.target.value)}
              className="min-h-11 w-full rounded-xl bg-surface-3 px-3 shadow-[inset_0_0_0_1px_var(--line)]"
            />
          </label>
          {galat && (
            <p role="alert" className="text-sm text-danger">
              {galat}
            </p>
          )}
          <button
            type="submit"
            disabled={proses}
            className="min-h-12 w-full rounded-full bg-accent font-bold font-medium text-white hover:bg-accent-hover disabled:opacity-50"
          >
            {proses ? "Memproses…" : "Masuk"}
          </button>
        </form>
      </Card>
      <p className="mt-4 text-center text-xs text-muted">Data latihan disinkronkan ke akun ini di semua perangkat.</p>
    </div>
  );
}
