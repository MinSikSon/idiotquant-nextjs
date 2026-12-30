import { getLocale, getMessages, getTimeZone, getTranslations } from 'next-intl/server';
import { pickMessages, shellNamespaces } from '@/i18n/client-messages';
import { ShellMessages } from '@/i18n/ShellMessages';
import "@/app/global.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { headers } from "next/headers";
import { isIosUserAgent } from "@/lib/iosViewport";
export async function generateViewport(): Promise<Viewport> {
  return {
    width: "device-width",
    initialScale: 1,
    ...(isIosUserAgent((await headers()).get("user-agent")) && { maximumScale: 1 }),
    viewportFit: "cover",
    themeColor: [
      { media: '(prefers-color-scheme: light)', color: '#ffffff' },
      { media: '(prefers-color-scheme: dark)', color: '#141416' },
    ],
  };
}
import { StoreProvider } from "./StoreProvider";
import { StockSearchProvider } from "@/components/stock-search-provider";
import PageInputShortcuts from "@/components/page-input-shortcuts";
import NavbarWithSimpleLinks from "@/components/navigation";
import { AuthProvider } from "@/components/auth-provider";
import { AttendanceCheckIn } from "@/components/attendance";
import { MobilePageHeaderProvider } from "@/components/mobile-page-header";
import { cn } from "@/lib/utils";

export const runtime = "edge";

const ogLocale = { ko: 'ko_KR', en: 'en_US', ja: 'ja_JP' } as const;
const schemaLocale = { ko: 'ko-KR', en: 'en-US', ja: 'ja-JP' } as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale() as keyof typeof ogLocale;
  const t = await getTranslations('seo.layout');
  return {
  metadataBase: new URL('https://idiotquant.com'),
  title: {
    default: t('title'),
    template: '%s | IdiotQuant',
  },
  description: t('description'),
  keywords: t('keywords').split('|'),
  icons: {
    icon: [
      { url: '/favicon.ico?v=20261014', sizes: 'any' },
      { url: '/icon.svg?v=20261014', type: 'image/svg+xml' },
    ],
    shortcut: '/favicon.ico?v=20261014',
    apple: '/apple-icon.png?v=20261014',
  },
  authors: [{ name: 'IdiotQuant', url: 'https://idiotquant.com' }],
  creator: 'IdiotQuant',
  publisher: 'IdiotQuant',
  appleWebApp: {
    capable: true,
    title: 'IdiotQuant',
    statusBarStyle: 'default',
  },
  formatDetection: { telephone: false },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    title: t('ogTitle'),
    description: t('ogDescription'),
    url: 'https://idiotquant.com',
    siteName: 'IdiotQuant',
    locale: ogLocale[locale],
    type: 'website',
    images: [
      { url: 'https://idiotquant.com/icon-512.png', width: 512, height: 512, alt: 'IdiotQuant' },
    ],
  },
  twitter: {
    card: 'summary',
    title: t('ogTitle'),
    description: t('twitterDescription'),
    images: ['https://idiotquant.com/icon-512.png'],
  },
  };
}

const jsonLdWebSite = (t: (key: 'siteDescription') => string, locale: keyof typeof schemaLocale) => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': 'https://idiotquant.com/#website',
  'inLanguage': schemaLocale[locale],
  'publisher': { '@id': 'https://idiotquant.com/#organization' },
  'name': 'IdiotQuant',
  'url': 'https://idiotquant.com',
  'description': t('siteDescription'),
  'potentialAction': {
    '@type': 'SearchAction',
    'target': {
      '@type': 'EntryPoint',
      'urlTemplate': 'https://idiotquant.com/analyze?ticker={search_term_string}',
    },
    'query-input': 'required name=search_term_string',
  },
});

const jsonLdOrg = (t: (key: 'orgDescription') => string) => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': 'https://idiotquant.com/#organization',
  'name': 'IdiotQuant',
  'url': 'https://idiotquant.com',
  'logo': 'https://idiotquant.com/icon-512.png',
  'description': t('orgDescription'),
});

const jsonLdApp = (t: (key: 'appDescription' | 'featureList') => string, locale: keyof typeof schemaLocale) => ({
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  '@id': 'https://idiotquant.com/#application',
  'publisher': { '@id': 'https://idiotquant.com/#organization' },
  'name': 'IdiotQuant',
  'url': 'https://idiotquant.com',
  'description': t('appDescription'),
  'applicationCategory': 'FinanceApplication',
  'operatingSystem': 'Web',
  'featureList': t('featureList'),
  'inLanguage': locale,
});

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const locale = await getLocale() as keyof typeof schemaLocale;
  const t = await getTranslations('seo.layout');
  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <link rel="preconnect" href="https://pagead2.googlesyndication.com" />
        <link rel="dns-prefetch" href="//pagead2.googlesyndication.com" />
        <link rel="dns-prefetch" href="//www.googletagservices.com" />
        <meta name="google-adsense-account" content="ca-pub-6995198721227228" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(()=>{let theme='dark';try{if(localStorage.getItem('theme')==='light')theme='light'}catch{};const root=document.documentElement;root.classList.toggle('dark',theme==='dark');root.style.colorScheme=theme==='dark'?'dark':'only light'})()`,
          }}
        />
      </head>
      <body className={cn(
        "desktop-workspace min-h-screen font-sans antialiased",
        "bg-surface-canvas dark:bg-surface-dark-canvas text-[var(--service-ink)]"
      )}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdWebSite(t, locale)) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrg(t)) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdApp(t, locale)) }} />
        <Script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6995198721227228"
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
        <ShellMessages locale={locale} timeZone={await getTimeZone()} messages={pickMessages(await getMessages(), shellNamespaces)}>
        <StoreProvider>
          <AuthProvider>
            <StockSearchProvider>
            <MobilePageHeaderProvider>
            <NavbarWithSimpleLinks />
            <AttendanceCheckIn />
            <PageInputShortcuts className={cn(
              "pt-[var(--navigation-h,48px)] md:pt-0",
              "pb-[var(--mobile-bottom-inset)] md:pb-0",
              "min-h-[100dvh] md:min-h-[calc(100dvh-var(--navigation-h,48px))] overflow-x-clip"
            )}>
              {children}
            </PageInputShortcuts>
            </MobilePageHeaderProvider>
            </StockSearchProvider>
          </AuthProvider>
        </StoreProvider>
        </ShellMessages>
      </body>
    </html>
  );
}
