import type { Locale } from './locales';

/** 원화 금액을 영어·일본어 관습대로 쓴다. 한국어 표기는 화면마다 달라서 호출부가 그대로 쥔다. */
export function formatKrw(won: number, locale: Exclude<Locale, 'ko'>, { signed = false } = {}): string {
    const sign = won < 0 ? '-' : signed && won > 0 ? '+' : '';
    const abs = Math.abs(Math.round(won));
    if (locale === 'en') {
        const body = abs < 1_000_000
            ? abs.toLocaleString('en-US')
            : new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(abs);
        return `${sign}₩${body}`;
    }
    // 億 이 붙는 금액은 한국어 표기(억·만)처럼 万 단위로 반올림한다.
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
