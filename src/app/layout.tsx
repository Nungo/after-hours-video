import type { Metadata } from "next";
import "./globals.css";

// Fonts, StoreProvider, demo panel and the effects layer arrive in tasks 7, 8 and 13.

export const metadata: Metadata = {
  title: "After Hours Video",
  description: "A haunted video rental store. Rent a tape, return it by 12pm, or else.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
