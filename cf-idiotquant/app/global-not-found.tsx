import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import Link from 'next/link';
import './global.css';

export async function generateMetadata(): Promise<Metadata> {
    return { title: (await getTranslations('notFound'))('metaTitle') };
}

export default async function GlobalNotFound() {
    const t = await getTranslations('notFound');
    return (
        <html lang={await getLocale()}>
            <body>
                <main className="mx-auto max-w-xl px-6 py-16">
                    <h1 className="text-2xl font-semibold">{t('title')}</h1>
                    <Link href="/" className="mt-4 inline-block underline underline-offset-4">{t('goHome')}</Link>
                </main>
            </body>
        </html>
    );
}
