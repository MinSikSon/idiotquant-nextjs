import { createTranslator } from 'next-intl';
import { defaultLocale, isLocale, localeCookie, type Locale } from '@/i18n/locales';
import ko from '../../messages/ko.json' with { type: 'json' };
import en from '../../messages/en.json' with { type: 'json' };
import ja from '../../messages/ja.json' with { type: 'json' };
import { financialLabelKeys } from '@/i18n/financial-labels';

/**
 * 공유 결과의 문구.
 *
 * 스냅샷(링크·파일·캡처에 담기는 값)은 **공유하는 사람의 화면 언어로** 만들어 `locale` 에 적어 둔다.
 * 받는 사람의 화면은 그 `locale` 의 번역기로 표를 찾고, 화면 자체의 문구만 자기 언어로 보여 준다.
 * 옛 스냅샷은 `locale` 이 없으므로 한국어다.
 */
export type ShareT = (key: string, values?: Record<string, string | number>) => string;

const dicts = { ko, en, ja } as const;
const cache = new Map<string, ShareT>();

/** 지금 언어의 번역기. namespace 는 기본 `share`. */
export function shareText(locale: Locale, namespace = 'share'): ShareT {
  const id = `${locale}:${namespace}`;
  let t = cache.get(id);
  if (!t) {
    t = createTranslator({ locale, messages: dicts[locale] as typeof ko, namespace: namespace as 'share' }) as unknown as ShareT;
    cache.set(id, t);
  }
  return t;
}

/** 스냅샷을 만드는 사람의 화면 언어. 브라우저 밖(서버·테스트)에서는 한국어다. */
export function sharerLocale(): Locale {
  if (typeof document === 'undefined') return defaultLocale;
  const saved = document.cookie.split(/;\s*/).find(part => part.startsWith(`${localeCookie}=`))?.slice(localeCookie.length + 1);
  return isLocale(saved) ? saved : defaultLocale;
}

/** 한국어 원문 계정과목·모델 이름을 그 언어로. 사전에 없으면 원문 그대로. */
export function financialText(locale: Locale): (label: string) => string {
  const t = shareText(locale, 'financialLabels');
  return label => Object.hasOwn(financialLabelKeys, label) ? t(financialLabelKeys[label as keyof typeof financialLabelKeys]) : label;
}
