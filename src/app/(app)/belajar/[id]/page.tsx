import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { BelajarView } from "@/components/BelajarView";

export const metadata: Metadata = { title: "Mode Belajar · Latihan SKD" };

export default function Page() {
  return (
    <ClientOnly>
      <BelajarView />
    </ClientOnly>
  );
}
