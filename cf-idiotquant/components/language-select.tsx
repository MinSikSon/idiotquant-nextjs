'use client';

import { Globe } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { isLocale, localeCookie, localeNames } from '@/i18n/locales';

export function LanguageSelect() {
    const locale = useLocale();
    const t = useTranslations('nav');
    const router = useRouter();
    const [pending, startTransition] = useTransition();

    return <div className="relative">
        <Globe size={20} aria-hidden="true" /><span aria-hidden="true">{isLocale(locale) && localeNames[locale]}</span>
        <select aria-label={t('language')} value={locale} disabled={pending} className="absolute inset-0 h-full w-full cursor-pointer appearance-none text-base opacity-0 disabled:cursor-wait"
            onChange={event => {
                const nextLocale = event.currentTarget.value;
                if (!isLocale(nextLocale) || nextLocale === locale) return;
                const secure = window.location.protocol === 'https:' ? '; Secure' : '';
                document.cookie = `${localeCookie}=${nextLocale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
                startTransition(() => router.refresh());
            }}>
            {Object.entries(localeNames).map(([value, label]) => <option key={value} value={value} lang={value}>{label}</option>)}
        </select>
    </div>;
}
