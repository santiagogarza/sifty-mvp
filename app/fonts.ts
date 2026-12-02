import {
  Noto_Nastaliq_Urdu,
  Noto_Sans_Arabic,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_SC,
} from "next/font/google";

/**
 * Script fallbacks so no locale renders tofu on a machine without the
 * script installed. Latin and Cyrillic come from the system stack in
 * `globals.css`. None are preloaded: each face carries Google's
 * `unicode-range` slices, so a browser downloads only the glyphs a page
 * actually uses (an English page downloads none of these).
 */

const arabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-arabic",
  display: "swap",
  preload: false,
});

const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  variable: "--font-noto-nastaliq",
  display: "swap",
  preload: false,
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  variable: "--font-noto-devanagari",
  display: "swap",
  preload: false,
});

const bengali = Noto_Sans_Bengali({
  subsets: ["bengali"],
  variable: "--font-noto-bengali",
  display: "swap",
  preload: false,
});

const simplifiedChinese = Noto_Sans_SC({
  variable: "--font-noto-sc",
  display: "swap",
  preload: false,
});

/** Class names that define the `--font-noto-*` variables `globals.css` stacks use. */
export const fontVariables = [arabic, nastaliq, devanagari, bengali, simplifiedChinese]
  .map((font) => font.variable)
  .join(" ");
