import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { StrategiView } from "@/components/StrategiView";

export const metadata: Metadata = { title: "Strategi · Latihan SKD" };

export default function Page() {
  return (
    <ClientOnly>
      <StrategiView />
    </ClientOnly>
  );
}
