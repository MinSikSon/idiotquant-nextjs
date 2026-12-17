/** @type {import('next').NextConfig} */
const nextConfig = {
    // Keep the 404 fallback static when the main layout reads a locale cookie.
    // 한 번 연 페이지는 60초 동안 서버에 다시 묻지 않고 바로 보여준다. 길게 잡으면
    // 서버에서 그린 화면(홈·관리자 등)의 오래된 내용이 그만큼 오래 보인다.
    experimental: { globalNotFound: true, staleTimes: { dynamic: 60 } },
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'contents.kyobobook.co.kr',
                port: '',
                pathname: '/sih/fit-in/458x0/pdt/9780060555665.jpg',
            },
            {
                protocol: 'http',
                hostname: 'k.kakaocdn.net',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'k.kakaocdn.net',
                pathname: '/**',
            },
            {
                protocol: 'https',
                hostname: 'kr-logo-api.tofu89223.workers.dev',
                port: '',
                pathname: '/view/**',
            },
            {
                protocol: 'https',
                hostname: 'img.logo.dev',
                port: '',
                pathname: '/**',
            },
            // 기존 images.domains → remotePatterns 로 이전 (Next 16 에서 domains 제거됨)
            { protocol: 'https', hostname: 'cdn.pixabay.com' },
            { protocol: 'https', hostname: 'encrypted-tbn0.gstatic.com' },
            { protocol: 'https', hostname: 'encrypted-tbn1.gstatic.com' },
            { protocol: 'https', hostname: 'encrypted-tbn2.gstatic.com' },
            { protocol: 'https', hostname: 'encrypted-tbn3.gstatic.com' },
            { protocol: 'https', hostname: 'mud-kage.kakao.com' },
            { protocol: 'https', hostname: 'example.com' },
        ],
    },
    env: {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
        NEXT_PUBLIC_KAKAO_REST_API_KEY: process.env.NEXT_PUBLIC_KAKAO_REST_API_KEY,
        // 관리자 디버그 패널에 보이는 빌드 커밋. Cloudflare Pages 가 빌드 때 넣어 준다.
        NEXT_PUBLIC_BUILD_SHA: process.env.CF_PAGES_COMMIT_SHA,
    },
    reactStrictMode: false,
    // reactStrictMode: true,

    // 예전 로그라이크 주소는 새 /games 경로로 보낸다.
    async redirects() {
        return [
            { source: '/game/roguelike', destination: '/games', permanent: true },
            // 기존 종목 검색 주소와 쿼리는 대표 분석 URL로 영구 이동한다.
        ];
    },
};

import bundleAnalyzer from '@next/bundle-analyzer';
import createNextIntlPlugin from 'next-intl/plugin';

const withBundleAnalyzer = bundleAnalyzer({
    enabled: process.env.ANALYZE === 'true', // 환경변수로 켜고 끄기
});

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(withBundleAnalyzer(nextConfig));
