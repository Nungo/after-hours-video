import type { Metadata } from "next";
import Link from "next/link";
import { Static } from "@/components/Static";

export const metadata: Metadata = { title: "Not in our system · After Hours Video" };

/** Any unknown address: a TV with no signal and the clerk's shrug. */
export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-20 sm:px-8">
      <h1 className="font-sign text-4xl tracking-[0.04em] uppercase">That tape isn&apos;t in our system</h1>
      <p className="mt-2 text-xl text-tube-dim">The clerk checks the computer twice. Nothing under that name.</p>
      <div className="crt mt-6">
        <div className="crt-screen">
          <div className="absolute inset-0">
            <Static />
          </div>
          <p className="osd osd-layer flex items-center justify-center" aria-hidden="true">
            <span className="osd-chip">No signal</span>
          </p>
        </div>
      </div>
      <p className="mt-6 text-xl">
        <Link href="/" className="btn btn-primary">
          Back to the shelves
        </Link>
      </p>
    </div>
  );
}
