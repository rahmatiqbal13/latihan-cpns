import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { PengaturanView } from "@/components/PengaturanView";

export const metadata: Metadata = { title: "Pengaturan · Latihan SKD" };

export default function Page() {
  return (
    <ClientOnly>
      <PengaturanView />
    </ClientOnly>
  );
}
