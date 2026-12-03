import { StoreHome } from "@/components/StoreHome";
import { StoreGate } from "@/components/StoreProvider";

export default function Home() {
  return (
    <StoreGate>
      <StoreHome />
    </StoreGate>
  );
}
