import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import "@/app/global.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { headers } from "next/headers";
import { isIosUserAgent } from "@/lib/iosViewport";
// iOS는 입력에 포커스하면 화면을 확대한다. 최대 배율을 1로 두면 이 확대만 막고 두 손가락 확대는 그대로 허용한다.
// 다른 기기에서는 같은 값이 두 손가락 확대까지 막으므로 iOS에만 넣는다.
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
import { ThemeProviderClient } from "./ThemeProviderClient";
import { AuthProvider } from "@/components/auth-provider";
import { MobilePageHeaderProvider } from "@/components/mobile-page-header";
import { cn } from "@/lib/utils";

// Cloudflare Pages uses the Edge Runtime for pages rendered with a locale cookie.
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
        {/* Pretendard 가변 폰트 — unicode-range에 따라 필요한 서브셋을 내려받는다. */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <link rel="preconnect" href="https://pagead2.googlesyndication.com" />
        <link rel="dns-prefetch" href="//pagead2.googlesyndication.com" />
        <link rel="dns-prefetch" href="//www.googletagservices.com" />
        <meta name="google-adsense-account" content="ca-pub-6995198721227228" />
        {/* 테마 선반영 — 다크가 기본이라, 렌더 전에 클래스를 붙여야 흰 화면이 한 번 번쩍이지 않는다.
            저장된 선택만 존중하고 OS 설정은 보지 않는다(선택한 적 없으면 다크).
            ThemeProviderClient의 초기 테마 판정과 기준이 같아야 한다. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(()=>{let theme='dark';try{if(localStorage.getItem('theme')==='light')theme='light'}catch{};const root=document.documentElement;root.classList.toggle('dark',theme==='dark');root.style.colorScheme=theme})()`,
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
        <NextIntlClientProvider>
        <StoreProvider>
          <ThemeProviderClient>
            <AuthProvider>
              <StockSearchProvider>
              <MobilePageHeaderProvider>
              <NavbarWithSimpleLinks />
              {/* 모바일 상단 헤더와 하단 안전 영역. 데스크톱 헤더는 문서 흐름 안에 있다. */}
              {/* min-h-screen(100vh) 이 아니라 100dvh 다.
                  모바일 브라우저에서 100vh 는 주소창이 접혔을 때의 큰 높이라, 주소창이
                  보이는 동안에는 화면보다 늘 커진다 — 내용이 다 들어가는 페이지에서도
                  주소창 높이만큼 끌려 내려갔다 튕겨 오는 헛스크롤이 생긴다. dvh 는 지금
                  보이는 높이라 그 차이가 없다.
                  padding 은 box-sizing:border-box 라 이 높이에 포함된다(상단바와 고정 탭 + 하단 기기 안전 영역).
                  가로만 자를 때 clip 을 써야 sticky 헤더의 기준이 이 main 으로 바뀌지 않는다. */}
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
          </ThemeProviderClient>
        </StoreProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
