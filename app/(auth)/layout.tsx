import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import * as React from "react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative min-h-dvh flex items-center justify-center px-6 py-14 bg-[var(--bg)]">
      <div className="absolute end-3 top-3">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
