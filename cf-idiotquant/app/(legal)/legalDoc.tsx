import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";

/** 키를 문자열로 조합해 읽기 때문에, 사전 스키마 없는 느슨한 번역 함수 모양으로 쓴다. */
export type Translator = {
    (key: string, values?: Record<string, unknown>): string;
    raw(key: string): unknown;
    has(key: string): boolean;
    rich(key: string, values: Record<string, unknown>): ReactNode;
};

export async function legalT(namespace: "legal.terms" | "legal.privacy" | "legal.refund"): Promise<Translator> {
    return (await getTranslations(namespace)) as unknown as Translator;
}

/** 사전의 `${key}.0`, `${key}.1` … 배열 항목을 값 치환해서 문자열 목록으로 읽는다. */
export function listItems(t: Translator, key: string, values: Record<string, string> = {}): string[] {
    const count = (t.raw(key) as unknown[]).length;
    return Array.from({ length: count }, (_, i) => t(`${key}.${i}`, values));
}

export function Section({ title, children, highlight }: { title: string; children: ReactNode; highlight?: boolean }) {
    return (
        <section className="mb-7">
            <h2 className={`text-base font-bold mb-2.5 ${highlight ? "text-brand-ink" : "text-neutral-900 dark:text-white"}`}>
                {title}
            </h2>
            <div className="text-sm leading-relaxed space-y-2">{children}</div>
        </section>
    );
}

export function List({ items }: { items: ReactNode[] }) {
    return (
        <ol className="list-decimal pl-5 space-y-1.5 marker:text-neutral-400 dark:marker:text-neutral-500">
            {items.map((item, i) => (
                <li key={i} className="pl-1">{item}</li>
            ))}
        </ol>
    );
}

/** 제목·시행일과 (한국어가 아닐 때) 한국어 원문 우선 안내를 그린다. */
export async function LegalHeader({ title }: { title: string }) {
    const [locale, doc] = await Promise.all([getLocale(), getTranslations("legal.doc")]);
    return (
        <>
            <h1 className="text-2xl font-black text-neutral-900 dark:text-white mb-1.5">{title}</h1>
            <p className="text-xs text-neutral-400 dark:text-neutral-500 mb-8">{doc("effectiveLabel", { date: doc("date") })}</p>
            {locale !== "ko" && (
                <p className="mb-7 rounded-lg border border-neutral-200 dark:border-border-subtle-dark px-3 py-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">{doc("koreanPrevails")}</p>
            )}
        </>
    );
}

/** 사전의 sN 구역(title + intro? + body? + items? + outro?)을 순서대로 그린다. */
export function Sections({ t, ids, highlight = [], values = {} }: { t: Translator; ids: string[]; highlight?: string[]; values?: Record<string, string> }) {
    return <>{ids.map(id => (
        <Section key={id} title={t(`${id}.title`)} highlight={highlight.includes(id)}>
            {t.has(`${id}.intro`) && <p>{t(`${id}.intro`)}</p>}
            {t.has(`${id}.body`) && <p>{t(`${id}.body`)}</p>}
            {t.has(`${id}.items`) && <List items={listItems(t, `${id}.items`, values)} />}
        </Section>
    ))}</>;
}
