import { faqFromMessages } from '@/lib/seo-content';
import { serverMessages } from '@/lib/server/requestLocale';
import type { Locale } from '@/i18n/locales';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { ArrowRight, Filter, Search, Calculator } from 'lucide-react';
import { STRATEGY_PRESETS_CLIENT } from '@/lib/constants/strategies';
import type ko from '@/messages/ko.json';

type StrategyId = keyof typeof ko.quant.plain;

// "퀀트" 를 검색해 들어온 사람이 읽는 글.
//
// **서버 컴포넌트다.** 이 페이지의 값은 글 자체라, 자바스크립트가 실행돼야 글이 보이면
// 크롤러에게도 사람에게도 늦다. 상태도 클릭도 없으므로 "use client" 를 붙이지 않는다.
//
// 전략 표는 `STRATEGY_PRESETS_CLIENT` 를 그대로 읽는다 — 스크리너가 쓰는 그 기준이다.
// 여기에 기준을 다시 적으면 언젠가 둘이 어긋나고, 그때 이 글은 거짓말이 된다.



// 문구는 사전 quant.steps.<n>·limits.<n>·tools.<id> 에 있다.
const STEPS = ['0', '1', '2'] as const;
const LIMITS = ['0', '1', '2', '3'] as const;
const TOOLS = [
  { id: 'screener', href: '/screener?mincap=500', icon: Filter },
  { id: 'analyze', href: '/analyze', icon: Search },
  { id: 'calculator', href: '/calculator', icon: Calculator },
] as const;

export default async function QuantPage() {
  const t = await getTranslations('quant');
  const FAQ = faqFromMessages(serverMessages(await getLocale() as Locale), 'quant');
  const strategies = await getTranslations('strategies');
  return (
    <div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas">
      <article className="desktop-guide-grid max-w-3xl lg:max-w-none mx-auto px-2 sm:px-6 py-10 sm:py-16">

        {/* ── 머리 ── */}
        <header>
          <h1 className="mt-3 text-[26px] sm:text-[38px] font-black leading-[1.3] text-neutral-900 dark:text-white break-keep">
            {t('heading')}
          </h1>
          <p className="mt-5 text-[15px] sm:text-base leading-[1.85] text-neutral-600 dark:text-neutral-300 break-keep">
            {t('intro')}
          </p>
        </header>

        {/* ── 절차 ── */}
        <section className="mt-14">
          <h2 className="text-[20px] sm:text-[26px] font-black text-neutral-900 dark:text-white break-keep">
            {t('stepsHeading')}
          </h2>
          <div className="mt-6 grid gap-3">
            {STEPS.map(n => (
              <div key={n} className="flex gap-4 rounded-2xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-4 sm:p-5">
                <span className="shrink-0 w-7 h-7 rounded-full bg-brand-light dark:bg-brand-muted/60 text-brand-ink grid place-items-center text-[13px] font-black">
                  {Number(n) + 1}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-black text-neutral-900 dark:text-white">{t(`steps.${n}.title`)}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-[1.8] text-neutral-600 dark:text-neutral-300 break-keep">
                    {t(`steps.${n}.body`)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── 전략 표 ── */}
        <section className="mt-14">
          <h2 className="text-[20px] sm:text-[26px] font-black text-neutral-900 dark:text-white break-keep">
            {t('strategiesHeading', { count: STRATEGY_PRESETS_CLIENT.length })}
          </h2>
          <p className="mt-3 text-[14px] leading-[1.85] text-neutral-600 dark:text-neutral-300 break-keep">
            {t('strategiesIntro')}
          </p>

          {/* 표가 아니라 목록이다. 세 칸짜리 표는 390px 화면에서 마지막 칸이 밖으로
              밀려나 옆으로 끌어야 읽히는데, 그 칸이 이 표에서 제일 중요한 말이다. */}
          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {STRATEGY_PRESETS_CLIENT.map(s => (
              <li
                key={s.id}
                className="rounded-2xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-4"
              >
                <h3 className="text-[14.5px] font-black text-neutral-900 dark:text-white">{strategies(`${s.id as StrategyId}.label`)}</h3>
                <p className="mt-1 font-mono text-[12.5px] text-brand-ink break-all">{strategies(`${s.id as StrategyId}.formula`)}</p>
                <p className="mt-2 text-[13px] leading-[1.75] text-neutral-600 dark:text-neutral-300 break-keep">
                  {t(`plain.${s.id as StrategyId}`)}
                </p>
              </li>
            ))}
          </ul>

          <Link
            href="/screener?mincap=500"
            className="mt-5 inline-flex items-center service-button gap-2 bg-brand hover:bg-brand-hover px-5 py-3 text-[14px] font-bold text-brand-on"
          >
            {t('applyInScreener')}
            <ArrowRight size={15} />
          </Link>
        </section>

        {/* ── 한계 ── */}
        <section className="mt-14">
          <h2 className="text-[20px] sm:text-[26px] font-black text-neutral-900 dark:text-white break-keep">
            {t('limitsHeading')}
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {LIMITS.map(n => (
              <div key={n} className="rounded-2xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-4 sm:p-5">
                <h3 className="text-[14.5px] font-black text-neutral-900 dark:text-white break-keep">{t(`limits.${n}.title`)}</h3>
                <p className="mt-1.5 text-[13px] leading-[1.8] text-neutral-600 dark:text-neutral-300 break-keep">{t(`limits.${n}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 시작하기 ── */}
        <section className="mt-14">
          <h2 className="text-[20px] sm:text-[26px] font-black text-neutral-900 dark:text-white break-keep">
            {t('toolsHeading')}
          </h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {TOOLS.map(tool => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="group rounded-2xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card p-4 sm:p-5 hover:border-brand/60 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Icon size={15} className="text-brand-ink shrink-0" />
                    <h3 className="text-[14.5px] font-black text-neutral-900 dark:text-white break-keep">{t(`tools.${tool.id}.title`)}</h3>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-[1.8] text-neutral-600 dark:text-neutral-300 break-keep">{t(`tools.${tool.id}.body`)}</p>
                </Link>
              );
            })}
          </div>
        </section>

        {/* ── FAQ ── 화면의 답변과 FAQPage 구조화 데이터가 같은 원본을 사용한다 */}
        <section className="mt-14">
          <h2 className="text-[20px] sm:text-[26px] font-black text-neutral-900 dark:text-white break-keep">
            {t('faqHeading')}
          </h2>
          <div className="mt-6 divide-y divide-neutral-100 dark:divide-border-subtle-dark/60 rounded-2xl border border-neutral-200 dark:border-border-subtle-dark bg-surface-card dark:bg-surface-dark-card">
            {FAQ.map(f => (
              <div key={f.q} className="p-4 sm:p-5">
                <h3 className="text-[14.5px] font-black text-neutral-900 dark:text-white break-keep">{f.q}</h3>
                <p className="mt-2 text-[13.5px] leading-[1.85] text-neutral-600 dark:text-neutral-300 break-keep">{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <p className="mt-12 text-[11.5px] leading-relaxed text-neutral-400 dark:text-neutral-500 break-keep">
          {t('disclaimer')}
        </p>
      </article>
    </div>
  );
}
