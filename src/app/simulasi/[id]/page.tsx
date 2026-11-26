import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { SimulasiView } from "@/components/SimulasiView";

export const metadata: Metadata = { title: "Simulasi · Latihan SKD" };

export default function Page() {
  return (
    <ClientOnly>
      <SimulasiView />
    </ClientOnly>
  );
}
