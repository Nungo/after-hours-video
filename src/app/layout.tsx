import type { Metadata } from "next";
import { Effects } from "@/components/Effects";
import { AnnouncerProvider } from "@/components/Announcer";
import { DemoPanel } from "@/components/DemoPanel";
import { RentalBar } from "@/components/RentalBar";
import { SiteHeader } from "@/components/SiteHeader";
import { SoundProvider } from "@/components/SoundProvider";
import { StoreProvider } from "@/components/StoreProvider";
import { anton, caveat, courierPrime, vt323 } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "After Hours Video",
  description: "A haunted video rental store. Rent a tape, return it by 12pm, or else.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${anton.variable} ${vt323.variable} ${caveat.variable} ${courierPrime.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-70 bg-tube px-3 py-1 text-void focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Skip to content
        </a>
        <StoreProvider>
          <SoundProvider>
            <AnnouncerProvider>
              <SiteHeader />
              <main id="main" tabIndex={-1} className="flex flex-1 flex-col outline-none">
                {children}
              </main>
              <RentalBar />
              <DemoPanel />
            </AnnouncerProvider>
          </SoundProvider>
        </StoreProvider>
        <Effects />
      </body>
    </html>
  );
}
