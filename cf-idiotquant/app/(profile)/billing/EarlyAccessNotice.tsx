import Link from "next/link";
import type { ReactNode } from "react";
import { RESEARCH_FEATURES, type ResearchPath } from "@/lib/researchAccess";

export default function EarlyAccessNotice({ researchDestination, children }: {
    researchDestination?: { path: ResearchPath; href: string };
    children?: ReactNode;
}) {
    return (
        <main className="mx-auto w-full max-w-2xl space-y-6 px-4 py-6 text-neutral-900 dark:text-neutral-100 sm:px-6 sm:py-10">
            <div>
                <Link href="/profile" className="inline-flex min-h-11 items-center text-sm font-medium text-brand-ink hover:underline">내 계정</Link>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">이용권 관리</h1>
            </div>
            <section aria-labelledby="early-access-title" className="rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                <h2 id="early-access-title" className="text-lg font-semibold">얼리액세스 무료 이용 중</h2>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                    지금은 로그인한 회원 누구나 종목 검색·발굴·분석·비교를 무료로 이용할 수 있습니다. 유료 이용권 판매를 시작하면 미리 알려 드립니다.
                </p>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                    얼리액세스 기간에 종목 분석을 이용하면 내 프로필에 얼리액세스 배지가 남습니다.
                </p>
                <Link href={researchDestination?.href ?? "/analyze"} prefetch={false}
                    className="service-button mt-4 inline-flex min-h-11 items-center bg-brand px-4 text-sm font-semibold text-brand-on hover:bg-brand-hover">
                    {RESEARCH_FEATURES[researchDestination?.path ?? "/analyze"].title} 이용하기
                </Link>
            </section>
            {children}
            <section aria-labelledby="pass-benefits-title" className="rounded-lg border border-neutral-300 bg-surface-card p-4 dark:border-border-subtle-dark dark:bg-surface-dark-card sm:p-5">
                <h2 id="pass-benefits-title" className="text-lg font-semibold">이용권 혜택</h2>
                <dl className="mt-3 space-y-2 break-keep text-sm leading-relaxed">
                    {(["/search", "/screener", "/analyze", "/compare"] as const).map(path => (
                        <div key={path}>
                            <dt className="inline font-semibold">{RESEARCH_FEATURES[path].title}</dt>{" "}
                            <dd className="inline text-neutral-600 dark:text-neutral-300">{RESEARCH_FEATURES[path].description}</dd>
                        </div>
                    ))}
                </dl>
            </section>
        </main>
    );
}
