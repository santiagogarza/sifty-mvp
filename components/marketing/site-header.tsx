import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { SiftyWordmark } from "@/components/marketing/sifty-wordmark";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils/cn";
import { useTranslations } from "next-intl";
import Link from "next/link";

export function SiteHeader() {
  const t = useTranslations("marketing.header");
  return (
    <header className="relative z-10">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-3 focus:z-20 focus:rounded-[var(--radius-sm)] focus:bg-[var(--surface)] focus:px-3 focus:py-2 focus:text-[13px]"
      >
        {t("skipToContent")}
      </a>
      <nav
        aria-label={t("navLabel")}
        className="mx-auto flex min-h-14 w-full max-w-5xl items-center justify-between gap-3 px-5 py-2 sm:px-6"
      >
        <SiftyWordmark />
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-1 sm:gap-2">
          <LanguageSwitcher />
          <Link
            href="/pricing"
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "hidden sm:inline-flex",
            )}
          >
            {t("pricing")}
          </Link>
          <Link href="/sign-in" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {t("signIn")}
          </Link>
          <Link href="/sign-up" className={buttonVariants({ variant: "primary", size: "sm" })}>
            {t("startFree")}
          </Link>
        </div>
      </nav>
    </header>
  );
}
