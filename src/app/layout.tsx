import type { Metadata } from "next";
import { StoreGate, StoreProvider } from "@/components/StoreProvider";
import "./globals.css";

// Fonts, the demo panel and the effects layer arrive in tasks 8 and 13.

export const metadata: Metadata = {
  title: "After Hours Video",
  description: "A haunted video rental store. Rent a tape, return it by 12pm, or else.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <StoreProvider>
          <StoreGate>{children}</StoreGate>
        </StoreProvider>
      </body>
    </html>
  );
}
