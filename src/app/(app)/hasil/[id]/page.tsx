import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { HasilView } from "@/components/HasilView";

export const metadata: Metadata = { title: "Hasil · Latihan SKD" };

export default function Page() {
  return (
    <ClientOnly>
      <HasilView />
    </ClientOnly>
  );
}
