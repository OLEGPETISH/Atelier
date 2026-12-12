import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SITE_NAME } from "@/lib/brand";
import "../globals.css";

const localizedMetadata = {
  ru: { title: "Atelier Bloom&Co — одежда с характером", description: "Ателье индивидуального пошива, ремонта и переделки одежды. Мастерство, которое чувствуется в деталях." },
  ro: { title: "Atelier Bloom&Co — haine cu personalitate", description: "Croitorie, reparații și transformări vestimentare, realizate cu grijă pentru detalii." },
  en: { title: "Atelier Bloom&Co — clothing with character", description: "Custom tailoring, garment alterations and redesign, made with care for every detail." },
} as const;

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale: localeParam } = await params;
  const locale = routing.locales.find((item) => item === localeParam) ?? routing.defaultLocale;
  const copy = localizedMetadata[locale];
  return {
    title: { default: copy.title, template: `%s | ${SITE_NAME}` },
    description: copy.description,
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://atelier.workers.dev"),
    openGraph: { type: "website", siteName: SITE_NAME, locale: locale === "ro" ? "ro_RO" : locale === "en" ? "en_US" : "ru_RU", title: copy.title, description: copy.description },
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  setRequestLocale(locale);
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <body className="min-h-screen antialiased">
        <NextIntlClientProvider messages={messages}>
          <SiteHeader />
          {children}
          <SiteFooter />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
