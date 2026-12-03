import type { Metadata } from "next";
import { Channel13 } from "@/components/Channel13";
import { MemberPage } from "@/components/StoreHome";

export const metadata: Metadata = { title: "Channel 13 · After Hours Video" };

export default function Channel13Page() {
  return (
    <MemberPage>
      <Channel13 />
    </MemberPage>
  );
}
