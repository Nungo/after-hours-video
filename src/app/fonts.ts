import localFont from "next/font/local";

// Self-hosted from @fontsource (SIL Open Font License), so builds don't depend on Google Fonts.

/** Condensed display face for store signage. */
export const anton = localFont({
  src: "../../node_modules/@fontsource/anton/files/anton-latin-400-normal.woff2",
  variable: "--font-anton",
  weight: "400",
  display: "swap",
});

/** VHS on-screen display and body text. */
export const vt323 = localFont({
  src: "../../node_modules/@fontsource/vt323/files/vt323-latin-400-normal.woff2",
  variable: "--font-vt323",
  weight: "400",
  display: "swap",
});

/** Typewriter face for the name typed on the member card. */
export const courierPrime = localFont({
  src: [
    { path: "../../node_modules/@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2", weight: "400" },
    { path: "../../node_modules/@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-courier-prime",
  display: "swap",
});

/** Handwritten due dates on sticker labels. */
export const caveat = localFont({
  src: "../../node_modules/@fontsource/caveat/files/caveat-latin-600-normal.woff2",
  variable: "--font-caveat",
  weight: "600",
  display: "swap",
});
