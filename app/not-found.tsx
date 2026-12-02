import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils/cn";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <main className="min-h-dvh flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <div className="text-eyebrow mb-3">404</div>
        <h1 className="text-display text-[40px]">This corner is empty.</h1>
        <p className="mt-2 text-[14px] text-[var(--fg-muted)]">
          Maybe the link is old, or the task moved on. Either way, Sifty is over here.
        </p>
        {/* Full load so signed-in visitors follow the server redirect without painting marketing chrome. */}
        <a href="/" className={cn(buttonVariants({ variant: "primary", size: "lg" }), "mt-6")}>
          Go to Sifty
        </a>
      </div>
    </main>
  );
}
