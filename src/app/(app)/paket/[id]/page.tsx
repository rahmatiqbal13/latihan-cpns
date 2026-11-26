import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { DetailPaketView } from "@/components/PaketView";

export const metadata: Metadata = { title: "Paket · Latihan SKD" };

export default function Page() {
  return (
    <ClientOnly>
      <DetailPaketView />
    </ClientOnly>
  );
}
