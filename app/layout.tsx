import { Analytics } from "@/components/observability/analytics";
import { SentryClient } from "@/components/observability/sentry-client";
import { BOTID_PROTECTED_ROUTES } from "@/lib/abuse/botid-routes";
import { localeDirection } from "@/lib/i18n/config";
import { clientMessages } from "@/lib/i18n/messages";
import { getSiteUrl } from "@/lib/site/config";
import { BotIdClient } from "botid/client";
import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import { fontVariables } from "./fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("marketing.site");
  const title = t("title");
  const description = t("description");
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: title, template: "%s — Sifty" },
    description,
    openGraph: {
      type: "website",
      siteName: "Sifty",
      title,
      description,
      url: "/",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    applicationName: "Sifty",
    appleWebApp: {
      title: "Sifty",
      capable: true,
      statusBarStyle: "black-translucent",
    },
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [
        { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      ],
      apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f3ec" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0c08" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      dir={localeDirection(locale)}
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <BotIdClient protect={[...BOTID_PROTECTED_ROUTES]} />
        {/* Render the theme as early as possible so the first paint is correct. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(()=>{try{const s=localStorage.getItem("sifty.theme")||"system";const m=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";const t=s==="system"?m:s;document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(_){}})();`,
          }}
        />
      </head>
      <body className="min-h-dvh">
        <NextIntlClientProvider messages={clientMessages(await getMessages())}>
          {children}
        </NextIntlClientProvider>
        <SentryClient />
        <Analytics />
      </body>
    </html>
  );
}
