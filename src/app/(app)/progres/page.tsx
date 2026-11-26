import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { ProgresView } from "@/components/ProgresView";

export const metadata: Metadata = { title: "Progres · Latihan SKD" };

export default function Page() {
  return (
    <ClientOnly>
      <ProgresView />
    </ClientOnly>
  );
}
