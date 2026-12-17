const nextConfig = {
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
        NEXT_PUBLIC_BUILD_SHA: process.env.CF_PAGES_COMMIT_SHA,
    },
    reactStrictMode: false,

    async redirects() {
        return [
            { source: '/game/roguelike', destination: '/games', permanent: true },
        ];
    },
};

import bundleAnalyzer from '@next/bundle-analyzer';
import createNextIntlPlugin from 'next-intl/plugin';

const withBundleAnalyzer = bundleAnalyzer({
    enabled: process.env.ANALYZE === 'true',
});

const withNextIntl = createNextIntlPlugin();

export default withNextIntl(withBundleAnalyzer(nextConfig));
