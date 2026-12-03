import type { Metadata } from "next";
import { MemberPage } from "@/components/StoreHome";
import { TapeDeck } from "@/components/TapeDeck";

export const metadata: Metadata = { title: "Player · After Hours Video" };

export default function TapePage() {
  return (
    <MemberPage>
      <TapeDeck />
    </MemberPage>
  );
}
