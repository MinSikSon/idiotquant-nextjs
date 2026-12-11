import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { faqFromMessages, faqSchema, type FaqItem } from '@/lib/seo-content';
import { serverMessages } from '@/lib/server/requestLocale';
import type { Locale } from '@/i18n/locales';

// 클라이언트 도구가 로딩 중이어도 설명과 답변은 서버 HTML에 포함한다.
// items 대신 faq 를 주면 요청 언어의 사전에서 질문·답변을 꺼낸다.
export default async function PageAnswers({ title, path, items: given, faq, related = true }: {
  title: string; path: string; items?: readonly FaqItem[]; faq?: Parameters<typeof faqFromMessages>[1]; related?: boolean;
}) {
  const t = await getTranslations("faq");
  const locale = await getLocale() as Locale;
  const items = given ?? (faq ? faqFromMessages(serverMessages(locale), faq) : []);
  return (
    <section aria-label={t("help", { title })} className="desktop-page-answers mx-auto max-w-5xl lg:max-w-none px-4 py-10 sm:px-6 sm:py-14">
      <h2 className="text-lg font-semibold tracking-tight">{t("heading", { title })}</h2>
      <div className="mt-5 divide-y divide-neutral-200 border-y border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
        {items.map(({ q, a }) => (
          <details key={q} className="group py-4">
            <summary className="cursor-pointer list-none text-sm font-medium">{q}<span aria-hidden="true" className="float-right ml-3 text-brand-ink group-open:rotate-45">＋</span></summary>
            <p className="mt-3 text-sm leading-7 text-neutral-600 dark:text-neutral-300">{a}</p>
          </details>
        ))}
      </div>
      {related && <nav aria-label={t("related")} className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm text-brand-ink">
        {[
          ['/quant', t('quant')], ['/screener', t('screener')],
          ['/analyze', t('analyze')], ['/calculator', t('calculator')],
        ].filter(([href]) => href !== path).map(([href, label]) => (
          <Link key={href} href={href} className="underline underline-offset-4">{label}</Link>
        ))}
      </nav>}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema(items, path, locale)).replace(/</g, '\\u003c') }} />
    </section>
  );
}
