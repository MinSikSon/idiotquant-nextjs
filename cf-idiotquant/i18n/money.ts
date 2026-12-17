import type { Locale } from './locales';

export function formatKrw(won: number, locale: Exclude<Locale, 'ko'>, { signed = false } = {}): string {
    const sign = won < 0 ? '-' : signed && won > 0 ? '+' : '';
    const abs = Math.abs(Math.round(won));
    if (locale === 'en') {
        const body = abs < 1_000_000
            ? abs.toLocaleString('en-US')
            : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(abs);
        return `${sign}₩${body}`;
    }
    const value = abs >= 100_000_000 ? Math.round(abs / 10_000) * 10_000 : abs;
    const oku = Math.floor(value / 100_000_000);
    const man = Math.floor((value % 100_000_000) / 10_000);
    const rest = value % 10_000;
    const parts: string[] = [];
    if (oku) parts.push(`${oku.toLocaleString('ja-JP')}億`);
    if (man) parts.push(`${man.toLocaleString('ja-JP')}万`);
    if (!oku && !man) parts.push(rest.toLocaleString('ja-JP'));
    else if (!oku && rest) parts.push(rest.toLocaleString('ja-JP'));
    return `${sign}${parts.join('')}ウォン`;
}
