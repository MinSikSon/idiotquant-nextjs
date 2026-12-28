import { createTranslator } from 'next-intl';
import { defaultLocale, isLocale, localeCookie, type Locale } from '@/i18n/locales';
import ko from '../../messages/ko.json' with { type: 'json' };
import en from '../../messages/en.json' with { type: 'json' };
import ja from '../../messages/ja.json' with { type: 'json' };
import { financialLabelKeys } from '@/i18n/financial-label-keys';

export type ShareT = (key: string, values?: Record<string, string | number>) => string;

const dicts = {
  ko: { share: ko.share, shareFreshness: ko.shareFreshness, financialLabels: ko.financialLabels, strategies: ko.strategies, calculator: ko.calculator },
  en: { share: en.share, shareFreshness: en.shareFreshness, financialLabels: en.financialLabels, strategies: en.strategies, calculator: en.calculator },
  ja: { share: ja.share, shareFreshness: ja.shareFreshness, financialLabels: ja.financialLabels, strategies: ja.strategies, calculator: ja.calculator },
} as const;
type ShareNamespace = keyof typeof dicts.ko;
const cache = new Map<string, ShareT>();

export function shareText(locale: Locale, namespace: ShareNamespace = 'share'): ShareT {
  const id = `${locale}:${namespace}`;
  let t = cache.get(id);
  if (!t) {
    t = createTranslator({ locale, messages: dicts[locale], namespace: namespace as 'share' }) as unknown as ShareT;
    cache.set(id, t);
  }
  return t;
}

export function sharerLocale(): Locale {
  if (typeof document === 'undefined') return defaultLocale;
  const saved = document.cookie.split(/;\s*/).find(part => part.startsWith(`${localeCookie}=`))?.slice(localeCookie.length + 1);
  return isLocale(saved) ? saved : defaultLocale;
}

export function financialText(locale: Locale): (label: string) => string {
  const t = shareText(locale, 'financialLabels');
  return label => Object.hasOwn(financialLabelKeys, label) ? t(financialLabelKeys[label as keyof typeof financialLabelKeys]) : label;
}
