// -----------------------------
// Root layout for every page: <html lang/dir>, fonts, theme, header,
// footer and the assistant button. One layout per language segment.
// -----------------------------
// Global styles first, so component styles (CSS modules) can override them.
import "@/styles/globals.css";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Amiri, Noto_Naskh_Arabic, Noto_Sans, Noto_Sans_Arabic, Noto_Serif } from "next/font/google";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Assistant } from "@/components/assistant/Assistant";
import { SetupNotice } from "@/components/layout/SetupNotice";
import { MotionLayer } from "@/components/motion/MotionLayer";
import { LOCALES, dirOf } from "@/lib/i18n";
import { resolveLocale } from "@/lib/i18n/server";
import { SITE_URL, hasSupabase } from "@/lib/env";

// -----------------------------
// Fonts (self-hosted by next/font, no request to Google at runtime)
// -----------------------------
const amiri = Amiri({
  subsets: ["arabic", "latin", "latin-ext"],
  weight: ["400", "700"],
  variable: "--font-amiri",
});
const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600"],
  variable: "--font-naskh",
});
const serif = Noto_Serif({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-serif",
});
const sansAr = Noto_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500"], variable: "--font-sans-ar" });
const sans = Noto_Sans({ subsets: ["latin", "latin-ext"], weight: ["400", "500"], variable: "--font-sans" });
const FONT_VARIABLES = [amiri, naskh, serif, sansAr, sans].map((f) => f.variable).join(" ");

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

// -----------------------------
// Metadata: titles, description, language alternates, link previews
// -----------------------------
export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale, t } = await resolveLocale(params);
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: `${t.meta.siteName} | ${t.meta.tagline}`, template: `%s | ${t.meta.siteName}` },
    description: t.meta.description,
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}`])),
    },
    openGraph: {
      siteName: t.meta.siteName,
      locale,
      type: "website",
    },
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3eee6" },
    { media: "(prefers-color-scheme: dark)", color: "#160f10" },
  ],
};

// Before first paint: use the saved theme, otherwise the system setting.
const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )theme=(light|dark)/);var t=m?m[1]:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.dataset.theme=t;}catch(e){}})();`;

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale, t } = await resolveLocale(params);
  const theme = (await cookies()).get("theme")?.value;

  return (
    <html
      lang={locale}
      dir={dirOf(locale)}
      data-theme={theme === "dark" || theme === "light" ? theme : undefined}
      className={FONT_VARIABLES}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          {t.nav.skip}
        </a>
        {hasSupabase ? (
          <>
            <Header locale={locale} t={t} />
            <main id="main" tabIndex={-1}>
              {children}
            </main>
            <Footer locale={locale} t={t} />
            <Assistant locale={locale} t={t.assistant} />
            <MotionLayer />
          </>
        ) : (
          <main id="main">
            <SetupNotice t={t} />
          </main>
        )}
      </body>
    </html>
  );
}
