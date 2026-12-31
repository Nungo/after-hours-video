import type { Metadata, Viewport } from "next";
import { Effects } from "@/components/Effects";
import { AnnouncerProvider } from "@/components/Announcer";
import { DemoPanel } from "@/components/DemoPanel";
import { RentalBar } from "@/components/RentalBar";
import { SiteHeader } from "@/components/SiteHeader";
import { SoundProvider } from "@/components/SoundProvider";
import { StoreProvider } from "@/components/StoreProvider";
import { anton, caveat, courierPrime, vt323 } from "./fonts";
import "./globals.css";

const DESCRIPTION = "A haunted video rental store. Rent a tape, return it by 12pm, or else.";

// Absolute URLs for the share image: the production domain on Vercel, localhost otherwise.
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "After Hours Video",
  description: DESCRIPTION,
  applicationName: "After Hours Video",
  openGraph: {
    type: "website",
    siteName: "After Hours Video",
    title: "After Hours Video",
    description: DESCRIPTION,
  },
  twitter: { card: "summary_large_image", title: "After Hours Video", description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#0a0b0a", colorScheme: "dark" };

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
