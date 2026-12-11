import type { Metadata } from 'next';
import Link from 'next/link';
import ko from '../messages/ko.json';
import en from '../messages/en.json';
import ja from '../messages/ja.json';
import './global.css';

// 요청 쿠키를 읽으면 동적 라우트가 되어 Cloudflare Pages 빌드가 Edge Runtime 선언을 요구한다.
// 정적으로 두고 세 언어를 함께 보여 준다.
const texts = [['ko', ko.notFound], ['en', en.notFound], ['ja', ja.notFound]] as const;

export const metadata: Metadata = { title: ko.notFound.metaTitle };

export default function GlobalNotFound() {
    return (
        <html lang="ko">
            <body>
                <main className="mx-auto max-w-xl px-6 py-16">
                    {texts.map(([lang, t]) => (
                        <section key={lang} lang={lang} className="mb-6">
                            <h1 className="text-2xl font-semibold">{t.title}</h1>
                            <Link href="/" className="mt-2 inline-block underline underline-offset-4">{t.goHome}</Link>
                        </section>
                    ))}
                </main>
            </body>
        </html>
    );
}
