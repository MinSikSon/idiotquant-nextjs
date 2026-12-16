"use client";

import { DetailPopoverPortal } from '@/components/detail-popover-portal';
import { useLocale, useTranslations } from "next-intl";
import { useFinancialLabels } from "@/i18n/financial-labels";
import { krIncomeValue } from "@/lib/utils/financialIncome";
import { latestFirst } from "@/lib/utils/financialPeriods";
import React, { useMemo } from "react";
import { formatKoreanUnit, ONE_HUNDRED_MILLION } from "@/lib/utils/financeCalc";
import { cn } from "@/lib/utils";
import { LockedAnalysisValue } from "@/components/locked-analysis-value";
import * as Tabs from "@radix-ui/react-tabs";
import * as Popover from "@radix-ui/react-popover";
import { TrendingUp, TrendingDown, Info, BookOpen, BarChart2, Minus } from "lucide-react";

interface FinancialTablesProps {
    showHistory?: boolean;
    kiBS: any;
    kiIS: any;
}

type RowDef = { label: string; key: string; isTotal?: boolean; description: string };
type SectionDef = { label: string; labelEn: string; accent: string; dotColor: string; rows: RowDef[] };

const BS_SECTIONS: SectionDef[] = [
    {
        label: "자산", // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        labelEn: "ASSETS",
        accent: "border-brand/50 bg-brand-light text-brand-ink-hover dark:bg-brand-muted/40 dark:text-brand-ink",
        dotColor: "bg-brand-ink",
        rows: [
            { label: "유동자산", key: "cras", description: "1년 내 현금화 가능한 자산 — NCAV 청산가치의 핵심 안전마진 원천" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "고정자산", key: "fxas", description: "설비·토지·무형자산 등 현금화에 1년 이상 소요되는 장기 자산" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "자산총계", key: "total_aset", isTotal: true, description: "유동자산 + 고정자산의 합계 — 기업이 보유한 총 자산 규모" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        ],
    },
    {
        label: "부채", // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        labelEn: "LIABILITIES",
        accent: "border-rose-400/50 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
        dotColor: "bg-rose-400",
        rows: [
            { label: "유동부채", key: "flow_lblt", description: "1년 이내 상환해야 하는 단기 채무 — 단기 유동성 리스크 지표" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "고정부채", key: "fix_lblt", description: "만기 1년 초과 장기 차입금·회사채 등" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "부채총계", key: "total_lblt", isTotal: true, description: "총 채무 합계 — 청산가치(NCAV) 계산 시 유동자산에서 전액 차감" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        ],
    },
    {
        label: "자본", // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        labelEn: "EQUITY",
        accent: "border-emerald-400/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-brand-ink",
        dotColor: "bg-emerald-400",
        rows: [
            { label: "자본금", key: "cpfn", description: "주주가 납입한 주식의 액면가 총액" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "이익잉여금", key: "prfi_surp", description: "순이익 중 배당하지 않고 사내에 유보한 잉여금 — 클수록 재무 안정" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "자본총계", key: "total_cptl", isTotal: true, description: "순자산(자산 − 부채) — 주주 몫의 실체이자 S-RIM 모델 기초 체력" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        ],
    },
];

const IS_SECTIONS: SectionDef[] = [
    {
        label: "수익", // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        labelEn: "REVENUE",
        accent: "border-indigo-400/50 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
        dotColor: "bg-indigo-400",
        rows: [
            { label: "매출액", key: "sale_account", isTotal: true, description: "제품·서비스 판매 총 수입 (Top-line) — 성장성의 핵심 척도" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "매출원가", key: "sale_cost", description: "제품 생산에 직접 투입된 원재료·가공비" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "매출총이익", key: "sale_totl_prfi", description: "매출액 − 매출원가 (Gross Profit) — 순수 제조·판매 마진" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        ],
    },
    {
        label: "영업", // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        labelEn: "OPERATING",
        accent: "border-violet-400/50 bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300",
        dotColor: "bg-violet-400",
        rows: [
            { label: "판관비", key: "sell_mang", description: "임직원 급여·마케팅·임차료 등 판매비와 관리비 전체" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "영업이익", key: "bsop_prti", isTotal: true, description: "본업 수익력(EBIT) — 매출총이익에서 판관비를 뺀 진짜 이익" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        ],
    },
    {
        label: "영업외손익", // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        labelEn: "NON-OPERATING",
        accent: "border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
        dotColor: "bg-amber-400",
        rows: [
            { label: "영업외수익", key: "bsop_non_ernn", description: "이자·배당 등 본업 외 활동에서 발생한 수익" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "영업외비용", key: "bsop_non_expn", description: "이자비용 등 본업 외 활동에서 발생한 비용" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "경상이익", key: "op_prfi", isTotal: true, description: "영업이익에 영업외손익을 반영한 이익" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "특별이익", key: "spec_prfi", description: "제공 재무제표에서 특별이익으로 분류한 금액" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "특별손실", key: "spec_loss", description: "제공 재무제표에서 특별손실로 분류한 금액" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        ],
    },
    {
        label: "순이익", // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        labelEn: "NET INCOME",
        accent: "border-teal-400/50 bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
        dotColor: "bg-teal-400",
        rows: [
            { label: "세전손익(계산)", key: "pretax_income", isTotal: true, description: "경상이익 + 특별이익 − 특별손실. 필요한 항목이 없으면 표시하지 않습니다." }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "법인세 등(차액)", key: "tax_difference", description: "계산한 세전손익 − 당기순이익. 법인세 외 조정이 포함될 수 있어 공시 법인세비용과 다를 수 있습니다." }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
            { label: "당기순이익", key: "thtr_ntin", isTotal: true, description: "세금·금융비용 모두 반영한 최종 순이익 (Bottom-line)" }, // i18n-ignore financial-labels 원문 키, 화면은 useFinancialLabels 로 번역
        ],
    },
];

function pctChange(curr: number, prev: number): number | null {
    if (!prev || prev === 0) return null;
    return ((curr - prev) / Math.abs(prev)) * 100;
}

function InfoPopover({ label, description, isTotal }: { label: string; description: string; isTotal?: boolean }) {
      const t = useTranslations("statementTable");
    const translated = useFinancialLabels();
    return (
        <Popover.Root>
            <Popover.Trigger asChild>
                <button
                    type="button"
                    aria-label={t("explanation", { label: translated(label) })}
                    className={cn("inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-md text-left leading-relaxed hover:bg-neutral-100 dark:hover:bg-surface-dark-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2", isTotal ? "font-semibold text-neutral-900 dark:text-neutral-100" : "font-medium text-neutral-700 dark:text-neutral-300")}
                >
                    <span>{translated(label)}</span><Info size={14} aria-hidden="true" className="shrink-0 text-neutral-500 dark:text-neutral-400" />
                </button>
            </Popover.Trigger>
            <DetailPopoverPortal>
                <Popover.Content
                    side="right"
                    sideOffset={6}
                    avoidCollisions
                    collisionPadding={12}
                    className="z-[200] w-80 max-w-[calc(100vw-24px)] rounded-xl bg-neutral-900 border border-neutral-700/60 p-4 shadow-2xl shadow-black/40 animate-in fade-in zoom-in-95 duration-150 focus:outline-none"
                >
                    <p className="text-[13px] font-semibold text-amber-400 mb-1.5 uppercase tracking-normal">{translated(label)}</p>
                    <p className="text-[13px] text-neutral-300 leading-relaxed">{translated(description)}</p>
                    <Popover.Arrow className="fill-neutral-700/60" />
                </Popover.Content>
            </DetailPopoverPortal>
        </Popover.Root>
    );
}

function YoYBadge({ pct, showHistory }: { pct: number | null; showHistory: boolean }) {
    if (pct === null || Math.abs(pct) < 0.05) {
        return <span className="text-[13px] font-mono text-neutral-300 dark:text-neutral-700"><Minus size={8} /></span>;
    }
    if (!showHistory) return <LockedAnalysisValue />;
    const isUp = pct >= 0;
    return (
        <span className={cn(
            "inline-flex items-center gap-0.5 text-[13px] font-semibold font-mono",
            isUp ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"
        )}>
            {isUp ? <TrendingUp size={8} /> : <TrendingDown size={8} />}
            {isUp ? "+" : ""}{pct.toFixed(1)}%
        </span>
    );
}

const TAB_TRIGGER_BASE = [
    "flex min-h-11 min-w-0 items-center justify-center gap-1.5 whitespace-nowrap px-2 sm:px-3 py-1.5 rounded-md text-[13px] font-bold [&_svg]:hidden sm:[&_svg]:block transition-all duration-150",
    "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200",
    "data-[state=active]:bg-white dark:data-[state=active]:bg-surface-dark-elevated",
    "data-[state=active]:shadow-sm",
].join(" ");

function FinancialTable({ sections, data, showHistory }: { sections: SectionDef[]; data: any; showHistory: boolean }) {
      const t = useTranslations("statementTable");
    const translated = useFinancialLabels();
    const locale = useLocale();
    const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "KRW", currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 2 });
    const periods: any[] = useMemo(() => latestFirst<any>(data?.output).slice(0, 5), [data]);

    if (!periods.length) return (
        <div className="py-16 text-center text-[15px] text-neutral-600 dark:text-neutral-300">
            {t("loadFailed")}
        </div>
    );

    return (
        <div className="min-w-0">
            <p className="border-b border-neutral-200 px-3 py-2 text-[13px] leading-5 text-neutral-600 dark:border-border-subtle-dark dark:text-neutral-300 sm:hidden">{t("scrollHint")}</p>
        <div className="relative max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-brand-ink" role="region" aria-label={t("financialPeriods")} tabIndex={0}>
            <table className="w-full table-fixed border-separate border-spacing-0 text-[15px]" style={{ minWidth: `${128 + periods.length * 144}px` }}>
                <caption className="sr-only">{t("caption")}</caption>
                <colgroup>
                    <col className="w-32 sm:w-44" />
                    {periods.map((_, index) => <col key={index} className="w-36 sm:w-44" />)}
                </colgroup>
                <thead>
                    <tr className="border-b border-neutral-200 dark:border-border-subtle-dark">
                        <th scope="col" className="sticky left-0 z-20 border-b border-r border-neutral-200 bg-neutral-50 px-4 py-4 text-left dark:border-border-subtle-dark dark:bg-surface-dark-card sm:px-5">
                            <span className="text-[13px] font-semibold text-neutral-600 dark:text-neutral-300 select-none">
                                {t("account")}
                            </span>
                        </th>
                        {periods.map((p, i) => {
                            const raw = p.stac_yymm ?? "";
                            const date = raw.replace(/^(\d{4})(\d{2})$/, "$1.$2");
                            return (
                                <th
                                    key={i}
                                    scope="col"
                                    className={cn(
                                        "border-b border-r border-neutral-200 px-4 py-4 text-right align-top dark:border-border-subtle-dark sm:px-5",
                                        i === 0 && "bg-brand-light/50 dark:bg-brand-muted/10"
                                    )}
                                >
                                    <div className="flex flex-col items-end gap-0.5">
                                        <span className={cn(
                                            "text-[13px] font-semibold",
                                            i === 0 ? "text-brand-ink dark:text-brand-ink" : "text-neutral-600 dark:text-neutral-300"
                                        )}>
                                            {i === 0 ? t("latest") : t("earlier", { count: i })}
                                        </span>
                                        <span className={cn(
                                            "text-[14px] font-semibold leading-6 tabular-nums whitespace-normal break-keep",
                                            i === 0 ? "text-neutral-900 dark:text-white" : "text-neutral-500 dark:text-neutral-400"
                                        )}>
                                            {date || "—"}
                                        </span>
                                    </div>
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {sections.map((section) => (
                        <React.Fragment key={section.label}>
                            {/* Section group header */}
                            <tr>
                                <th
                                    colSpan={periods.length + 1}
                                    className="border-b border-neutral-200 bg-neutral-50 px-3 py-2.5 text-left dark:border-border-subtle-dark dark:bg-surface-dark-muted sm:px-5"
                                >
                                    <div className={cn(
                                        "inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[13px] font-semibold select-none",
                                        section.accent
                                    )}>
                                        <span className={cn("w-1.5 h-1.5 rounded-full shrink-0", section.dotColor)} />
                                        <span>{translated(section.label)}</span>
                                    </div>
                                </th>
                            </tr>

                            {section.rows.map((row) => {
                                const vals = periods.map((p) => krIncomeValue(p, row.key));
                                const yoy = vals.length >= 2 && vals[0] !== null && vals[1] !== null ? pctChange(vals[0], vals[1]) : null;
                                const isNeg0 = vals[0] !== null && vals[0] < 0;

                                return (
                                    <tr
                                        key={row.key}
                                        className={cn(
                                            "group border-b border-neutral-100 dark:border-border-subtle-dark/50 transition-colors duration-100",
                                            row.isTotal
                                                ? "bg-surface-canvas/80 dark:bg-surface-dark-card/20 hover:bg-surface-muted-hover/70 dark:hover:bg-surface-dark-card/40"
                                                : "hover:bg-surface-muted-hover/60 dark:hover:bg-surface-dark-card/10"
                                        )}
                                    >
                                        {/* Label */}
                                        <th scope="row" className={cn(
                                            "sticky left-0 z-10 border-b border-r border-neutral-200 px-4 py-4 text-left font-normal transition-colors duration-100 dark:border-border-subtle-dark sm:px-5",
                                            row.isTotal
                                                ? "bg-surface-canvas dark:bg-surface-dark-card group-hover:bg-surface-muted-hover dark:group-hover:bg-surface-dark-muted"
                                                : "bg-surface-card dark:bg-surface-dark-card group-hover:bg-surface-muted-hover/60 dark:group-hover:bg-surface-dark-muted/10"
                                        )}>
                                            <InfoPopover label={row.label} description={row.description} isTotal={row.isTotal} />
                                        </th>

                                        {/* Values */}
                                        {vals.map((val, i) => (
                                            <td
                                                key={i}
                                                className={cn(
                                                    "border-b border-r border-neutral-200 px-4 py-4 text-right font-mono tabular-nums whitespace-nowrap dark:border-border-subtle-dark sm:px-5",
                                                    i === 0 && "bg-brand-light/30 dark:bg-brand-muted/5"
                                                )}
                                            >
                                                <div className="flex flex-col items-end gap-0.5">
                                                    <span className={cn(
                                                        isNeg0 && i === 0
                                                            ? "text-rose-600 dark:text-rose-400 font-bold"
                                                            : showHistory && val !== null && val < 0
                                                                ? "text-rose-500 dark:text-rose-500 font-medium"
                                                                : row.isTotal
                                                                    ? "font-bold text-neutral-900 dark:text-neutral-100"
                                                                    : "font-medium text-neutral-700 dark:text-neutral-300",
                                                        "text-[15px]"
                                                    )}>
                                                        {!showHistory && i > 0 && val !== null ? <LockedAnalysisValue /> : val === null ? "—" : (locale === "ko" ? formatKoreanUnit(val * ONE_HUNDRED_MILLION) : currency.format(val * ONE_HUNDRED_MILLION))}
                                                    </span>
                                                    {i === 0 && row.key !== "tax_difference" && <YoYBadge pct={yoy} showHistory={showHistory} />}
                                                </div>
                                            </td>
                                        ))}
                                    </tr>
                                );
                            })}
                        </React.Fragment>
                    ))}
                </tbody>
            </table>
        </div>
        </div>
    );
}

export default function FinancialTables({ kiBS, kiIS, showHistory = true }: FinancialTablesProps) {
    const t = useTranslations("statementTable");
    const financial = useTranslations("financialLabels");
    if (!kiBS?.output?.length || !kiIS?.output?.length) return null;

    const footer = (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 sm:px-5 py-2 sm:py-3 border-t border-neutral-100 dark:border-border-subtle-dark">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-[13px] text-neutral-600 dark:text-neutral-300 font-mono">
                {t("source")}
            </span>
            <div className="ml-auto flex items-center gap-2">
                <span className="text-[13px] font-mono text-neutral-600 dark:text-neutral-300 flex items-center gap-1">
                    <TrendingUp size={8} className="text-emerald-500" /> {t("periodChange")}
                </span>
            </div>
        </div>
    );

    return (
        <Tabs.Root defaultValue="bs" className="w-full">
            {/* Tab Bar */}
            <div className="flex items-center justify-between gap-2 px-0 sm:px-5 py-1.5 sm:py-3 border-b border-neutral-100 dark:border-border-subtle-dark bg-surface-canvas/50 dark:bg-surface-dark-card/20">
                <Tabs.List className="grid w-full grid-cols-2 sm:flex sm:w-auto gap-1 bg-surface-canvas dark:bg-surface-dark-card rounded-lg p-1">
                    <Tabs.Trigger
                        value="bs"
                        className={cn(TAB_TRIGGER_BASE, "data-[state=active]:text-brand-ink-hover dark:data-[state=active]:text-brand-ink")}
                    >
                        <BookOpen size={12} />
                        {financial("balanceSheet")}
                    </Tabs.Trigger>
                    <Tabs.Trigger
                        value="is"
                        className={cn(TAB_TRIGGER_BASE, "data-[state=active]:text-emerald-700 dark:data-[state=active]:text-emerald-300")}
                    >
                        <BarChart2 size={12} />
                        {financial("incomeStatement")}
                    </Tabs.Trigger>
                </Tabs.List>
                <span className="hidden sm:block text-[13px] font-mono font-bold text-neutral-600 dark:text-neutral-300 uppercase tracking-normal">
                    {t("summary")}
                </span>
            </div>

            <Tabs.Content value="bs" className="focus:outline-none">
                <FinancialTable sections={BS_SECTIONS} data={kiBS} showHistory={showHistory} />
                {footer}
            </Tabs.Content>

            <Tabs.Content value="is" className="focus:outline-none">
                <FinancialTable sections={IS_SECTIONS} data={kiIS} showHistory={showHistory} />
                {footer}
            </Tabs.Content>
        </Tabs.Root>
    );
}
