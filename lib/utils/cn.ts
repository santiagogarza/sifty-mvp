import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// `text-num` (tabular numerals, app/globals.css) is unknown to tailwind-merge,
// which would otherwise file it with the text colors and drop one of them.
const twMerge = extendTailwindMerge<"text-num">({
  extend: { classGroups: { "text-num": ["text-num"] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
