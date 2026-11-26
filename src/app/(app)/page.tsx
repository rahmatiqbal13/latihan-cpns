import { BerandaView } from "@/components/BerandaView";
import { ClientOnly } from "@/components/ClientOnly";

export default function Page() {
  return (
    <ClientOnly>
      <BerandaView />
    </ClientOnly>
  );
}
