import { auth } from "@/auth";
import { getResearchAccess, researchSubscriptionRequired } from "@/lib/server/researchAccess";
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import "@/app/global.css";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#141416' },
  ],
};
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

export const metadata: Metadata = {
  metadataBase: new URL('https://idiotquant.com'),
  title: {
    default: 'IdiotQuant - NCAV·저PBR·저PER 주식 스크리너',
    template: '%s | IdiotQuant',
  },
  description: 'NCAV·PBR·PER 등 재무 기준으로 종목을 발굴하고 국내·미국 주식의 재무지표와 가치 평가를 확인하세요. 종목 비교와 복리 계산기를 제공합니다.',
  keywords: [
    '퀀트 투자', 'NCAV 주식', '저평가 주식', '주식 스크리너',
    '저PBR 주식', '저PER 주식', 'S-RIM', '주식 재무분석',
    '목표주가', '종목 비교', '코스피 저평가', '코스닥 저평가',
    '퀀트 전략', '주식 발굴', '가치투자',
  ],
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
  alternates: {
    canonical: 'https://idiotquant.com',
  },
  openGraph: {
    title: 'IdiotQuant - NCAV·저PBR 주식 스크리너',
    description: '퀀트 알고리즘이 매일 코스피·코스닥 저평가 주식을 발굴합니다. NCAV, 저PBR, 저PER, S-RIM 전략 제공.',
    url: 'https://idiotquant.com',
    siteName: 'IdiotQuant',
    locale: 'ko_KR',
    type: 'website',
    images: [
      { url: 'https://idiotquant.com/icon-512.png', width: 512, height: 512, alt: 'IdiotQuant' },
    ],
  },
  twitter: {
    card: 'summary',
    title: 'IdiotQuant - NCAV·저PBR 주식 스크리너',
    description: '퀀트 알고리즘이 매일 코스피·코스닥 저평가 주식을 발굴합니다.',
    images: ['https://idiotquant.com/icon-512.png'],
  },
};

const jsonLdWebSite = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': 'https://idiotquant.com/#website',
  'inLanguage': 'ko-KR',
  'publisher': { '@id': 'https://idiotquant.com/#organization' },
  'name': 'IdiotQuant',
  'url': 'https://idiotquant.com',
  'description': '퀀트 전략 기반 주식 스크리너 및 재무분석 서비스',
  'potentialAction': {
    '@type': 'SearchAction',
    'target': {
      '@type': 'EntryPoint',
      'urlTemplate': 'https://idiotquant.com/analyze?ticker={search_term_string}',
    },
    'query-input': 'required name=search_term_string',
  },
};

const jsonLdOrg = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': 'https://idiotquant.com/#organization',
  'name': 'IdiotQuant',
  'url': 'https://idiotquant.com',
  'logo': 'https://idiotquant.com/icon-512.png',
  'description': '퀀트 알고리즘 기반 주식 스크리너 및 재무분석 서비스',
};

const jsonLdApp = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  '@id': 'https://idiotquant.com/#application',
  'publisher': { '@id': 'https://idiotquant.com/#organization' },
  'name': 'IdiotQuant',
  'url': 'https://idiotquant.com',
  'description': '퀀트 전략(NCAV, 저PBR, 저PER, S-RIM)으로 코스피·코스닥 저평가 주식을 매일 자동 발굴하는 주식 스크리너.',
  'applicationCategory': 'FinanceApplication',
  'operatingSystem': 'Web',
  'featureList': 'NCAV 스크리너, 저PBR 스크리너, 주식 재무분석, 주식 가치 평가, 종목 비교, 복리 계산기',
  'inLanguage': 'ko',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const researchRequiresSubscription = researchSubscriptionRequired();
  const [locale, researchAccess] = await Promise.all([
    getLocale(),
    researchRequiresSubscription ? auth().then(session => getResearchAccess(session?.user?.id)) : "allowed" as const,
  ]);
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
            navigation.tsx의 동기화 로직과 판정 기준이 같아야 한다. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('theme')!=='light')document.documentElement.classList.add('dark')}catch(e){document.documentElement.classList.add('dark')}`,
          }}
        />
      </head>
      <body className={cn(
        "desktop-workspace min-h-screen font-sans antialiased",
        "bg-surface-canvas dark:bg-surface-dark-canvas text-[var(--service-ink)]"
      )}>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdWebSite) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdOrg) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdApp) }} />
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
              <StockSearchProvider researchPreview={researchAccess !== "allowed"}>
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
              <main className={cn(
                "pt-[var(--navigation-h,48px)] md:pt-0",
                "pb-[var(--mobile-bottom-inset)] md:pb-0",
                "min-h-[100dvh] md:min-h-[calc(100dvh-var(--navigation-h,48px))] overflow-x-clip"
              )}>
                <PageInputShortcuts />
                {children}
              </main>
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
