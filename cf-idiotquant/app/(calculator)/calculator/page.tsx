"use client";

import { SecondarySection } from "@/components/secondary-section";
import { Suspense, useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { Dice5, Info } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/i18n/locales";

import { cn } from "@/lib/utils";
import { CONTROL_FOCUS_CLS, CONTROL_INPUT_CLS } from "@/lib/ui-controls";
import { PageHeader, PAGE_WIDTH } from "@/components/pageHeader";
import AssetGoal from "@/components/AssetGoal";
import GrowthChart from "./GrowthChart";
import CalculatorHistory from "./CalculatorHistory";
import { NumberField } from "./NumberField";
import {
    DEFAULTS, TAX_RATE,
    sanitize, maskDetail, simulate, parse, serialize, wonIn, pct,
    type CalcInputs, type Detail, type Periods, type RateMode,
} from "./calc";

const STORAGE_KEY = "compound_calc_inputs_v1";
const DETAIL_KEY = "compound_calc_detail_v1";

/* 공통 카드 표면 안에 조건과 결과를 나란히 배치한다. */

const CARD = cn(
    "rounded-2xl border bg-surface-card dark:bg-surface-dark-card",
    "border-neutral-200 dark:border-border-subtle-dark"
);
const DIVIDE = "border-neutral-100 dark:border-border-subtle-dark";

const ROW_CLS = cn(
    "grid grid-cols-[100px_minmax(0,1fr)] sm:grid-cols-[168px_1fr] gap-2 sm:gap-x-5 items-center [&>div]:min-w-0 [&>div>span]:shrink-0",
    "px-3 sm:px-5 py-1.5 sm:py-3 border-b last:border-b-0", DIVIDE
);
const LABEL_CLS = "text-[13px] font-bold text-neutral-700 dark:text-neutral-300";

/* 좁은 화면에서 접히는 부연 설명.
   설명글은 한 줄씩은 짧아도 전부 합치면 휴대폰 화면 몇 개 분량이라, 처음 오는 사람에게는
   도움이 되지만 두 번째부터는 눈금까지 가는 길을 늘리기만 한다. ⓘ 를 누르면 최상위
   div 의 data-help 가 켜져 한꺼번에 펼쳐진다 — 넓은 화면에서는 접지 않는다.
   여러 컴포넌트가 같이 쓰는 규칙이라 prop 을 층층이 내리는 대신 CSS 로 잇는다. */
const FOLD = "hidden group-data-[help=on]:block sm:block";

const HINT_CLS = cn(FOLD, "text-[11px] font-medium text-neutral-600 dark:text-neutral-400");
const NUM_CLS = "font-mono tabular-nums";

const INPUT_CLS = cn(
    "font-mono tabular-nums text-base sm:text-[15px] font-bold text-right",
    "text-neutral-900 dark:text-neutral-50 bg-surface-canvas dark:bg-surface-dark-canvas",
    "px-2 sm:px-3 py-2 min-w-0 w-full sm:w-[150px]",
    CONTROL_INPUT_CLS,
    "[appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
);

/** 연도별 명세에서 처음에 펴 두는 줄 수. */
const TABLE_PREVIEW = 10;

/** 손을 올리면 살짝 뜬다 — 홈의 버튼이 전부 이렇게 움직인다. */
const LIFT = "transition-colors duration-150";

/* 간단 단계에서 쓰는 눈금 범위.
   sanitize 의 한계값(초기 100만만원 등)을 그대로 쓰면 눈금 한 칸이 수백만원이라
   손가락으로 원하는 값을 짚을 수가 없다. 여기 값은 "흔히 넣는 범위"이고,
   그 밖의 값이 필요하면 상세 단계에서 직접 친다. */
const SLIDER_RANGE = {
    initial: { min: 0, max: 20_000, step: 100 },   // 0 ~ 2억 (만원)
    monthly: { min: 0, max: 500, step: 10 },       // 0 ~ 500만원
    rate: { min: -10, max: 30, step: 0.5 },        // %
    years: { min: 1, max: 40, step: 1 },
} as const;

function SliderRow({ id, label, hint, unit, value, range, format, onChange }: {
    id: string;
    label: string;
    hint?: string;
    unit: string;
    value: number;
    range: { min: number; max: number; step: number };
    format: (v: number) => string;
    onChange: (v: number) => void;
}) {
    /* 상세에서 눈금 밖의 값을 넣어두고 넘어오면 손잡이는 끝에 붙는데 숫자는 다른 값이라
       읽는 사람이 어느 쪽을 믿어야 할지 알 수 없다. 눈금을 그 값까지 넓혀 늘 일치시킨다. */
    const min = Math.min(range.min, value);
    const max = Math.max(range.max, value);

    return (
        <div className={cn("px-3 sm:px-5 py-1.5 sm:py-3 border-b last:border-b-0", DIVIDE)}>
            <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={id} className={LABEL_CLS}>
                    {label}
                    {hint && <span className={HINT_CLS}>{hint}</span>}
                </label>
                {/* 값을 크게 먼저 읽힌다 — 눈금을 움직이는 동안 보는 건 이 숫자다. */}
                <div className="flex items-baseline gap-1 shrink-0">
                    <span className={cn(NUM_CLS, "text-[19px] font-semibold text-neutral-900 dark:text-neutral-50")}>
                        {format(value)}
                    </span>
                    <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{unit}</span>
                </div>
            </div>
            <input
                id={id}
                data-page-input={id === "initial" ? "" : undefined}
                aria-keyshortcuts={id === "initial" ? "/ Escape" : undefined}
                type="range"
                min={min}
                max={max}
                step={range.step}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                aria-valuetext={`${format(value)}${unit}`}
                className={cn(
                    "block w-full mt-0 sm:mt-2.5 h-9 sm:h-6 bg-transparent cursor-pointer accent-brand",
                    "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-ink rounded-lg"
                )}
            />
            <div className="hidden group-data-[help=on]:flex sm:flex justify-between text-[10.5px] text-neutral-600 dark:text-neutral-400 -mt-0.5">
                <span>{format(min)}</span>
                <span>{format(max)}</span>
            </div>
        </div>
    );
}

/**
 * 상세 단계의 수익률 행 — 눈금과 입력칸을 함께 둔다.
 *
 * 상세는 정확히 치라고 있는 단계라 입력칸을 뺄 수 없다. 그렇다고 수익률처럼 이리저리
 * 흔들어 보는 값을 숫자로만 두면 한 번 고치는 데 손이 많이 간다. 굵게는 끌고 정확히는
 * 치도록 둘 다 둔다 — 같은 값을 보고 같은 값을 고치므로 어긋날 자리가 없다.
 *
 * 눈금은 0.5%p 로 끊고 입력칸은 0.1%p 다. 눈금으로 7%까지 간 뒤 7.3%가 필요하면
 * 그때 숫자를 치면 된다.
 */
function RateFieldRow({ id, label, hint, value, onChange }: {
    id: string;
    label: string;
    hint: string;
    value: number;
    onChange: (v: number) => void;
}) {
    const { min, step } = SLIDER_RANGE.rate;
    // 한계 밖의 값을 쳐 넣었으면 눈금을 거기까지 늘린다(손잡이와 숫자가 어긋나지 않게).
    const lo = Math.min(min, value);
    const hi = Math.max(SLIDER_RANGE.rate.max, value);
    const t = useTranslations("calculator");

    return (
        <div className={cn(ROW_CLS, "grid-cols-1 sm:grid-cols-[168px_1fr]")}>
            <label htmlFor={id} className={LABEL_CLS}>
                {label}<span className={HINT_CLS}>{hint}</span>
            </label>
            <div className="flex items-center gap-3">
                <input
                    type="range"
                    min={lo} max={hi} step={step}
                    value={value}
                    onChange={(e) => onChange(Number(e.target.value))}
                    aria-label={t("sliderScale", { label })}
                    aria-valuetext={`${value.toFixed(1)}%`}
                    className={cn(
                        "flex-1 min-w-0 h-11 sm:h-6 bg-transparent cursor-pointer accent-brand",
                        "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-ink rounded-lg"
                    )}
                />
                {/* 수익률은 음수가 될 수 있다 — 잃는 해를 넣어 보는 것이 이 칸의 쓸모다. */}
                <NumberField
                    id={id} value={value} onCommit={onChange} allowNegative
                    className={cn(INPUT_CLS, "w-[92px] sm:w-[92px] shrink-0")}
                />
                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400 shrink-0">%</span>
            </div>
        </div>
    );
}

function RateModeRow({ value, onChange }: { value: RateMode; onChange: (v: RateMode) => void }) {
    const t = useTranslations("calculator");
    return (
        <div className={cn("flex items-center justify-between gap-3 px-3 sm:px-5 py-1.5 sm:py-3 border-b last:border-b-0", DIVIDE)}>
            <span className={LABEL_CLS}>
                {t("rateMode")}
                <span className={HINT_CLS}>
                    {value === "fixed"
                        ? t("rateFixedHint")
                        : t("rateRangeHint")}
                </span>
            </span>
            <Segmented
                label={t("rateModeGroup")}
                value={value}
                onChange={onChange}
                options={[{ v: "fixed" as RateMode, label: t("fixed") }, { v: "range" as RateMode, label: t("range") }]}
            />
        </div>
    );
}

function RerollRow({ onReroll }: { onReroll: () => void }) {
    const t = useTranslations("calculator");
    return (
        <div className={cn("flex items-center justify-between gap-3 px-3 sm:px-5 py-1.5 sm:py-3 border-b last:border-b-0", DIVIDE)}>
            {/* 한 번 굴린 결과는 "일어날 수 있는 하나"일 뿐이다. 그 사실을 적어 두지 않으면
                마음에 드는 숫자가 나올 때까지 굴리고 그걸 예상으로 삼게 된다. */}
            <span className={cn(FOLD, "text-[11px] font-medium text-neutral-600 dark:text-neutral-400 leading-relaxed")}>
                {t.rich("rerollNote", {
                    b: (chunks) => <b className="font-bold text-neutral-700 dark:text-neutral-300">{chunks}</b>,
                    br: () => <br className="hidden sm:block" />,
                })}
            </span>
            <button
                type="button"
                onClick={onReroll}
                className={cn(
                    "inline-flex items-center gap-1.5 text-[11px] font-bold px-3.5 py-2 rounded-xl border shrink-0 ml-auto",
                    "border-neutral-200 dark:border-surface-dark-border",
                    "bg-surface-canvas dark:bg-surface-dark-canvas text-neutral-700 dark:text-neutral-300",
                    "hover:border-brand/50 dark:hover:border-brand/60", LIFT,
                    "focus:outline-none focus:ring-2 focus:ring-brand-ink"
                )}
            >
                <Dice5 size={13} strokeWidth={2} />
                {t("reroll")}
            </button>
        </div>
    );
}

function SectionHead({ title, note, action }: { title: string; note?: string; action?: ReactNode }) {
    return (
        <div className="mt-8 sm:mt-10 mb-3">
            <div className="flex min-h-12 items-center gap-3 flex-wrap">
                <h2 className="text-[19px] sm:text-[21px] font-black tracking-tight text-neutral-900 dark:text-white break-keep">
                    {title}
                </h2>
                {action && <div className="ml-auto">{action}</div>}
                {note && (
                    <span className={cn(FOLD, "ml-auto text-[11px] font-medium text-neutral-600 dark:text-neutral-400 text-right")}>
                        {note}
                    </span>
                )}
            </div>
        </div>
    );
}

function Segmented<T extends string | number>({
    value, options, onChange, label,
}: {
    value: T;
    options: { v: T; label: string }[];
    onChange: (v: T) => void;
    label: string;
}) {
    return (
        <div role="group" aria-label={label} className={cn("inline-flex rounded-xl w-fit border border-neutral-200 dark:border-surface-dark-border")}>
            {options.map((o, i) => (
                <button
                    key={String(o.v)}
                    type="button"
                    onClick={() => onChange(o.v)}
                    aria-pressed={value === o.v}
                    className={cn(
                        "text-[12.5px] font-bold px-3.5 py-1.5 min-h-11 min-w-11 flex-1 basis-0 first:rounded-l-lg last:rounded-r-lg transition-colors",
                        i > 0 && "border-l border-neutral-200 dark:border-surface-dark-border",
                        value === o.v
                            ? "bg-neutral-900 dark:bg-neutral-100 text-[#faf9f7] dark:text-surface-dark-canvas underline decoration-2 underline-offset-4"
                            : "bg-surface-card dark:bg-surface-dark-card text-neutral-600 dark:text-neutral-400 hover:bg-[#f2efe9] dark:hover:bg-surface-dark-hover",
                        CONTROL_FOCUS_CLS, "focus-visible:z-10"
                    )}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

export default function CompoundCalculatorPage() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas" />}>
            <Calculator />
        </Suspense>
    );
}

function Calculator() {
    const [{ inputs, detail }, setSettings] = useState<{ inputs: CalcInputs; detail: Detail }>({
        inputs: DEFAULTS, detail: "simple",
    });
    /* 좁은 화면에서만 접히는 설명글(FOLD)의 스위치. 넓은 화면은 이 값과 무관하게 늘 보인다. */
    const [showHelp, setShowHelp] = useState(false);
    /* 연도별 명세는 40년이면 40줄이다 — 처음엔 앞쪽만 편다. */
    const [tableOpen, setTableOpen] = useState(false);
    const readUrlRef = useRef(false);
    const t = useTranslations("calculator");
    const locale = useLocale() as Locale;
    const won = (man: number) => wonIn(man, locale);

    const saveSettings = useCallback((nextInputs: CalcInputs, nextDetail: Detail) => {
        setSettings({ inputs: nextInputs, detail: nextDetail });
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(nextInputs));
            localStorage.setItem(DETAIL_KEY, nextDetail);
        } catch { /* 저장 못 해도 계산은 된다 */ }
    }, []);

    /* 주소가 있으면 주소, 없으면 지난번에 쓰던 값. 링크로 받은 조건이 항상 이긴다. */
    const restoreSettings = useCallback((page: HTMLDivElement | null) => {
        if (!page || readUrlRef.current) return;
        readUrlRef.current = true;

        const fromUrl = parse(new URLSearchParams(window.location.search));
        if (fromUrl) {
            saveSettings(fromUrl.inputs, fromUrl.detail);
            return;
        }
        let savedInputs = DEFAULTS;
        let savedDetail: Detail = "simple";
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) savedInputs = sanitize(JSON.parse(saved));
            if (localStorage.getItem(DETAIL_KEY) === "detailed") savedDetail = "detailed";
        } catch {
            // 저장해둔 값이 깨졌으면 기본값으로 시작한다 — 화면을 막을 일은 아니다.
        }
        saveSettings(savedInputs, savedDetail);
    }, [saveSettings]);

    /** 이 단계에서 실제로 쓰이는 조건. 안 보이는 항목은 계산에서도 빠진다. */
    const effective = useMemo(() => maskDetail(inputs, detail), [inputs, detail]);
    const result = useMemo(() => simulate(effective), [effective]);
    const goalYear = inputs.target > 0 ? result.rows.find(row => row.value >= inputs.target)?.year : undefined;

    const set = <K extends keyof CalcInputs>(key: K, value: CalcInputs[K]) =>
        saveSettings(sanitize({ ...inputs, [key]: value }), detail);

    /* 씨앗만 바꾼다. 조건은 그대로 두고 "다른 갈래"만 다시 뽑는 것이다. */
    const reroll = () => set("seed", Math.floor(Math.random() * 1_000_000) + 1);

    const detailed = detail === "detailed";
    const ranged = effective.rateMode === "range";
    const loss = result.profit < 0;
    const stamp = loss ? t("stampLoss") : result.final >= result.principal * 2 ? t("stampDouble") : null;
    const signed = (v: number) => `${v >= 0 ? "+" : ""}${v}`;
    const comparisons = [
        { label: t("cmpKrw"), benchmark: result.valueComparison.krw, assumption: t("asmInflation", { rate: inputs.inflation }) },
        { label: t("cmpUsd"), benchmark: result.valueComparison.usd, assumption: t("asmUsd", { rate: signed(inputs.usdChange) }) },
        { label: t("cmpGold"), benchmark: result.valueComparison.gold, assumption: t("asmGold", { rate: signed(inputs.goldChange) }) },
    ];
    const moneyComparisons = [
        { label: t("cmpKrwM2"), benchmark: result.moneySupplyComparison.krw, assumption: t("asmKrwM2", { rate: inputs.krwM2Growth }) },
        { label: t("cmpUsdM2"), benchmark: result.moneySupplyComparison.usd, assumption: t("asmUsdM2", { rate: inputs.usdM2Growth }) },
    ];
    const basis = t("basis", {
        method: effective.method,
        period: t(`period${effective.periods}`),
        tax: effective.tax ? "yes" : "no",
        range: ranged ? "yes" : "no",
        min: effective.rateMin.toFixed(1),
        max: effective.rateMax.toFixed(1),
    });

    /* 연도별 명세는 40년을 고르면 40줄이라, 휴대폰에서는 이 표 하나가 화면 몇 개를 먹는다.
       만기 금액은 위 결과 칸에 이미 크게 적혀 있으니 표는 앞쪽만 펴 둔다. */
    const yearRows = result.rows.filter((d) => d.year > 0);
    const shownRows = tableOpen ? yearRows : yearRows.slice(0, TABLE_PREVIEW);

    return (
        <div
            ref={restoreSettings}
            className="landing-style-page group min-h-screen bg-surface-canvas dark:bg-surface-dark-canvas pt-3 sm:pt-4 pb-20 sm:pb-24"
            data-help={showHelp ? "on" : "off"}
        >
            <div className={PAGE_WIDTH.data}>

                {/* ── 문서 머리 ─────────────────────────────────── */}
                <PageHeader
                    title={t("title")}
                    mobileTitle={t("mobileTitle")}
                    containerClassName="p-0"
                    className="border-0 bg-transparent dark:bg-transparent [&>[data-header-main]]:p-0 [&_h1]:text-[18px] [&_h1]:min-[380px]:text-xl [&_h1]:sm:text-2xl [&_h1]:font-semibold [&_h1]:leading-[1.28]"
                    share={{ path: `/calculator?${serialize(effective, detail)}` }}
                    actions={<>
                        {/* 설명 스위치는 좁은 화면에만 둔다 — 넓은 화면에서는 접는 것이 없으니
                            눌러도 아무 일이 일어나지 않는 버튼이 된다. */}
                        <button
                            type="button"
                            onClick={() => setShowHelp((v) => !v)}
                            aria-pressed={showHelp}
                            aria-label={t("help")}
                            title={t("helpShow")}
                            className={cn(
                                "sm:hidden inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-2 min-h-11 min-w-11 justify-center rounded-xl border", LIFT,
                                showHelp
                                    ? "border-neutral-300 bg-neutral-100 text-neutral-900 underline decoration-2 underline-offset-4 dark:border-neutral-600 dark:bg-surface-dark-hover dark:text-neutral-100"
                                    : cn("border-neutral-200 dark:border-surface-dark-border bg-surface-card dark:bg-surface-dark-card",
                                         "text-neutral-700 dark:text-neutral-300")
                            )}
                        >
                            <Info size={13} strokeWidth={2} />
                            <span className="hidden min-[380px]:inline">{t("help")}</span>
                        </button>
                    </>}
                />

                <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,490px)_minmax(0,1fr)] lg:items-start">
                <section className="min-w-0 [&>div:first-child]:mt-0" aria-label={t("inputsSection")}>
                {/* ── 입력 ──────────────────────────────────────── */}
                <SectionHead title={t("inputs")} action={
                    <Segmented
                        label={t("detailGroup")}
                        value={detail}
                        onChange={(nextDetail) => saveSettings(inputs, nextDetail)}
                        options={[{ v: "simple" as Detail, label: t("simple") }, { v: "detailed" as Detail, label: t("detailed") }]}
                    />
                } />

                <div className={cn(CARD, "overflow-hidden")}>
                {/* 간단 단계는 눈금으로 — 값을 정확히 아는 게 아니라 "이쯤이면 얼마"를
                    가늠하는 단계다. 정확한 값이 필요하면 상세에서 직접 친다. */}
                {!detailed ? (
                    <>
                        <SliderRow
                            id="initial" label={t("initial")} hint={t("initialHint")} unit={t("unitMan")}
                            value={inputs.initial} range={SLIDER_RANGE.initial}
                            format={(v) => v.toLocaleString("ko-KR")}
                            onChange={(v) => set("initial", v)}
                        />
                        <SliderRow
                            id="monthly" label={t("monthly")} hint={t("monthlyHint")} unit={t("unitMan")}
                            value={inputs.monthly} range={SLIDER_RANGE.monthly}
                            format={(v) => v.toLocaleString("ko-KR")}
                            onChange={(v) => set("monthly", v)}
                        />
                        <RateModeRow value={inputs.rateMode} onChange={(v) => set("rateMode", v)} />
                        {inputs.rateMode === "fixed" ? (
                            <SliderRow
                                id="rate" label={t("rate")} hint={t("rateHint")} unit="%"
                                value={inputs.rate} range={SLIDER_RANGE.rate}
                                format={(v) => v.toFixed(1)}
                                onChange={(v) => set("rate", v)}
                            />
                        ) : (
                            <>
                                <SliderRow
                                    id="rateMin" label={t("rateMin")} hint={t("rateMinHint")} unit="%"
                                    value={inputs.rateMin} range={SLIDER_RANGE.rate}
                                    format={(v) => v.toFixed(1)}
                                    onChange={(v) => set("rateMin", v)}
                                />
                                <SliderRow
                                    id="rateMax" label={t("rateMax")} hint={t("rateMaxHint")} unit="%"
                                    value={inputs.rateMax} range={SLIDER_RANGE.rate}
                                    format={(v) => v.toFixed(1)}
                                    onChange={(v) => set("rateMax", v)}
                                />
                                <RerollRow onReroll={reroll} />
                            </>
                        )}
                        <SliderRow
                            id="years" label={t("years")} unit={t("unitYears")}
                            value={inputs.years} range={SLIDER_RANGE.years}
                            format={(v) => String(v)}
                            onChange={(v) => set("years", v)}
                        />
                    </>
                ) : (
                    <>
                        <div className={ROW_CLS}>
                            <label htmlFor="initial" className={LABEL_CLS}>
                                {t("initial")}<span className={HINT_CLS}>{t("initialHint")}</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <NumberField id="initial" value={inputs.initial}
                                    onCommit={(v) => set("initial", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{t("unitMan")}</span>
                            </div>
                        </div>

                        <div className={ROW_CLS}>
                            <label htmlFor="monthly" className={LABEL_CLS}>
                                {t("monthly")}<span className={HINT_CLS}>{t("monthlyHint")}</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <NumberField id="monthly" value={inputs.monthly}
                                    onCommit={(v) => set("monthly", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{t("unitMan")}</span>
                            </div>
                        </div>

                        <RateModeRow value={inputs.rateMode} onChange={(v) => set("rateMode", v)} />
                        {inputs.rateMode === "fixed" ? (
                            <RateFieldRow
                                id="rate" label={t("rate")} hint={t("rateHint")}
                                value={inputs.rate} onChange={(v) => set("rate", v)}
                            />
                        ) : (
                            <>
                                <RateFieldRow
                                    id="rateMin" label={t("rateMin")} hint={t("rateMinHint")}
                                    value={inputs.rateMin} onChange={(v) => set("rateMin", v)}
                                />
                                <RateFieldRow
                                    id="rateMax" label={t("rateMax")} hint={t("rateMaxHint")}
                                    value={inputs.rateMax} onChange={(v) => set("rateMax", v)}
                                />
                                <RerollRow onReroll={reroll} />
                            </>
                        )}

                        <div className={ROW_CLS}>
                            <label htmlFor="years" className={LABEL_CLS}>{t("years")}</label>
                            <div className="flex items-center gap-2">
                                <NumberField id="years" value={inputs.years}
                                    onCommit={(v) => set("years", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{t("unitYears")}</span>
                            </div>
                        </div>
                    </>
                )}

                {detailed && (
                    <>
                        <div className={ROW_CLS}>
                            <span className={LABEL_CLS}>
                                {t("method")}<span className={HINT_CLS}>{t("methodHint")}</span>
                            </span>
                            <Segmented
                                label={t("method")}
                                value={inputs.method}
                                onChange={(v) => set("method", v)}
                                options={[{ v: "compound" as const, label: t("compound") }, { v: "simple" as const, label: t("simpleInterest") }]}
                            />
                        </div>

                        {inputs.method === "compound" && (
                            <div className={cn(ROW_CLS, "grid-cols-1 min-[380px]:grid-cols-[100px_minmax(0,1fr)] sm:grid-cols-[168px_1fr]")}>
                                <span className={LABEL_CLS}>
                                    {t("periods")}<span className={HINT_CLS}>{t("periodsHint")}</span>
                                </span>
                                <Segmented
                                    label={t("periods")}
                                    value={inputs.periods}
                                    onChange={(v) => set("periods", v)}
                                    options={([1, 2, 4, 12] as Periods[]).map((v) => ({ v, label: t(`period${v}`) }))}
                                />
                            </div>
                        )}

                        <div className={ROW_CLS}>
                            <span className={LABEL_CLS}>{t("tax")}</span>
                            <label className="inline-flex items-center gap-2 text-[13px] font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer w-fit min-h-11">
                                <input type="checkbox" checked={inputs.tax} onChange={(e) => set("tax", e.target.checked)}
                                    className="w-4 h-4 accent-brand cursor-pointer" />
                                {t("taxDeduct", { rate: TAX_RATE })}
                            </label>
                        </div>

                        <div className={ROW_CLS}>
                            <label htmlFor="inflation" className={LABEL_CLS}>
                                {t("inflation")}<span className={HINT_CLS}>{t("inflationHint")}</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <NumberField id="inflation" value={inputs.inflation}
                                    onCommit={(v) => set("inflation", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">%</span>
                            </div>
                        </div>

                        <div className={ROW_CLS}>
                            <label htmlFor="usdChange" className={LABEL_CLS}>
                                {t("usdChange")}<span className={HINT_CLS}>{t("usdChangeHint")}</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <NumberField id="usdChange" value={inputs.usdChange} allowNegative
                                    onCommit={(v) => set("usdChange", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{t("perYear")}</span>
                            </div>
                        </div>

                        <div className={ROW_CLS}>
                            <label htmlFor="goldChange" className={LABEL_CLS}>
                                {t("goldChange")}<span className={HINT_CLS}>{t("goldChangeHint")}</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <NumberField id="goldChange" value={inputs.goldChange} allowNegative
                                    onCommit={(v) => set("goldChange", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{t("perYear")}</span>
                            </div>
                        </div>

                        <div className={ROW_CLS}>
                            <label htmlFor="krwM2Growth" className={LABEL_CLS}>
                                {t("krwM2")}<span className={HINT_CLS}>{t("m2Hint")}</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <NumberField id="krwM2Growth" value={inputs.krwM2Growth} allowNegative
                                    onCommit={(v) => set("krwM2Growth", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{t("perYear")}</span>
                            </div>
                        </div>

                        <div className={ROW_CLS}>
                            <label htmlFor="usdM2Growth" className={LABEL_CLS}>
                                {t("usdM2")}<span className={HINT_CLS}>{t("m2Hint")}</span>
                            </label>
                            <div className="flex items-center gap-2">
                                <NumberField id="usdM2Growth" value={inputs.usdM2Growth} allowNegative
                                    onCommit={(v) => set("usdM2Growth", v)} className={INPUT_CLS} />
                                <span className="text-[12.5px] text-neutral-600 dark:text-neutral-400">{t("perYear")}</span>
                            </div>
                        </div>
                    </>
                )}
                </div>

                {!detailed && (
                    <p className={cn(FOLD, "text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mt-3 px-1")}>
                        {t("simpleAssumptions", { rate: TAX_RATE })}
                    </p>
                )}
                </section>

                <section className="min-w-0 [&>div:first-child]:mt-0" aria-label={t("resultSection")}>
                {/* ── 결과 ──────────────────────────────────────── */}
                <SectionHead title={t("result")} note={basis} />

                <div className={cn(CARD, "flex items-end justify-between gap-2 sm:gap-5 flex-wrap px-3 sm:px-5 py-3 sm:py-6")}>
                    <div>
                        <div className="text-[10px] font-black tracking-[0.15em] text-neutral-600 dark:text-neutral-400 uppercase">
                            {t("maturity")}
                        </div>
                        <div className={cn(
                            NUM_CLS, "text-[30px] sm:text-[46px] font-semibold leading-none mt-1.5",
                            loss ? "text-[#b91c1c] dark:text-[#ef6a6a]" : "text-neutral-900 dark:text-neutral-50"
                        )}>
                            {won(result.final)}
                        </div>
                        {effective.inflation > 0 && (
                            <p className="text-[12.5px] text-neutral-600 dark:text-neutral-400 mt-1.5">
                                {t.rich("realValue", {
                                    rate: effective.inflation.toFixed(1),
                                    amount: won(result.real),
                                    strong: (chunks) => <strong className="font-bold text-neutral-600 dark:text-neutral-300">{chunks}</strong>,
                                })}
                            </p>
                        )}
                    </div>

                    {/* 도장 — 결과가 한눈에 좋은지 나쁜지. 어중간할 때는 찍지 않는다. */}
                    {stamp && (
                        <div className="text-[11px] font-black tracking-wide px-3 py-1.5 rounded-full bg-[#fef2f2] dark:bg-[#450a0a]/40 text-[#b91c1c] dark:text-[#ef6a6a] whitespace-nowrap">
                            {stamp}
                        </div>
                    )}
                </div>

                <div className={cn(CARD, "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 mt-3 overflow-hidden")}>
                    {[
                        { k: t("totalPrincipal"), v: won(result.principal), tone: "" },
                        { k: t("totalProfit"), v: won(result.profit), tone: loss ? "loss" : "gain" },
                        { k: t("cumret"), v: pct(result.cumret), tone: result.cumret < 0 ? "loss" : "gain" },
                        { k: t("cagr"), v: pct(result.cagr), tone: result.cagr < 0 ? "loss" : "gain" },
                    ].map((cell, i) => (
                        <div key={cell.k} className={cn(
                            "px-3 sm:px-4 py-2 sm:py-4",
                            i % 2 === 0 && cn("border-r", DIVIDE),
                            i === 1 && cn("sm:border-r lg:border-r-0 xl:border-r", DIVIDE),
                            i < 2 && cn("border-b sm:border-b-0 lg:border-b xl:border-b-0", DIVIDE)
                        )}>
                            <div className="text-[11.5px] text-neutral-600 dark:text-neutral-400">{cell.k}</div>
                            <div className={cn(
                                NUM_CLS, "text-[19px] font-semibold mt-0.5",
                                cell.tone === "gain" && "text-emerald-700 dark:text-[#2fa85a]",
                                cell.tone === "loss" && "text-[#b91c1c] dark:text-[#ef6a6a]"
                            )}>
                                {cell.v}
                            </div>
                        </div>
                    ))}
                </div>

                {/* ── 그래프 ────────────────────────────────────── */}
                <SectionHead title={t("growth")} note={t("growthNote")} />
                <div className="mt-3 sm:mt-4">
                    <GrowthChart rows={result.rows} />
                </div>

                <SecondarySection title={t("goal")} className="mt-4">
                <div className="mt-3 max-sm:[&_input]:text-base max-sm:[&_input]:min-h-11">
                    <AssetGoal target={inputs.target} current={result.final} onChange={v => set("target", v)}
                        format={won} unit={t("unitMan")} max={100_000_000_000}
                        note={t("goalNote")}>
                        <p className="text-neutral-600 dark:text-neutral-400">
                            {goalYear === undefined ? t("goalUnreached", { years: inputs.years })
                                : goalYear === 0 ? t("goalAlready")
                                : t("goalYear", { year: goalYear })}
                            {ranged && t("goalScenario")}
                        </p>
                    </AssetGoal>
                </div>
                </SecondarySection>

                {detailed && (
                    <SecondarySection title={t("dilution")} className="mt-4">
                        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                            {comparisons.map(({ label, benchmark, assumption }) => {
                                const relative = benchmark > 0 ? (result.final / benchmark - 1) * 100 : null;
                                const status = relative === null ? t("statusNone") : relative < -0.000001 ? t("statusDiluted") : relative > 0.000001 ? t("statusDefended") : t("statusKept");
                                return (
                                    <div key={label} className={cn(CARD, "px-3 py-2.5 sm:px-5 sm:py-4")}>
                                        <div className="text-[12px] font-bold text-neutral-600 dark:text-neutral-300">{label}</div>
                                        <div className={cn(NUM_CLS, "text-[23px] font-semibold mt-1", relative !== null && relative < 0 ? "text-[#b91c1c] dark:text-[#ef6a6a]" : "text-emerald-700 dark:text-[#2fa85a]")}>
                                            {relative === null ? "—" : pct(relative)}
                                        </div>
                                        <div className="text-[11px] font-bold text-neutral-600 dark:text-neutral-400 mt-1">{status} · {assumption}</div>
                                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                                            {t("benchmarkValue", { amount: won(benchmark) })}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        <p className="mt-2 px-1 text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                            {t("dilutionNote")}
                        </p>
                    </SecondarySection>
                )}

                {detailed && (
                    <SecondarySection title={t("moneySupply")} className="mt-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            {moneyComparisons.map(({ label, benchmark, assumption }) => {
                                const relative = benchmark > 0 ? (result.final / benchmark - 1) * 100 : null;
                                return (
                                    <div key={label} className={cn(CARD, "px-3 py-2.5 sm:px-5 sm:py-4")}>
                                        <div className="text-[12px] font-bold text-neutral-600 dark:text-neutral-300">{t("m2Versus", { label })}</div>
                                        <div className={cn(NUM_CLS, "text-[23px] font-semibold mt-1", relative !== null && relative < 0 ? "text-[#b91c1c] dark:text-[#ef6a6a]" : "text-emerald-700 dark:text-[#2fa85a]")}>
                                            {relative === null ? "—" : pct(relative)}
                                        </div>
                                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-1">{assumption}</div>
                                        <div className="text-[11px] text-neutral-600 dark:text-neutral-400 mt-2">{t("m2Benchmark", { amount: won(benchmark) })}</div>
                                    </div>
                                );
                            })}
                        </div>
                        <p className="mt-2 px-1 text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                            {t.rich("m2Note", {
                                bok: (chunks) => <a href="https://snapshot.bok.or.kr/search/M2" target="_blank" rel="noopener noreferrer" className="underline hover:text-brand-ink">{chunks}</a>,
                                fed: (chunks) => <a href="https://www.federalreserve.gov/releases/h6/current/" target="_blank" rel="noopener noreferrer" className="underline hover:text-brand-ink">{chunks}</a>,
                            })}
                        </p>
                    </SecondarySection>
                )}

                {/* ── 표 ────────────────────────────────────────── */}
                <SecondarySection title={t("yearly")} className="mt-4">
                <div className={cn(CARD, "overflow-x-auto mt-3 p-1.5")}>
                    <table className="w-full border-collapse text-[13px]">
                        <thead>
                            <tr>
                                {(ranged
                                    ? [t("colYear"), t("colThatYear"), t("colPrincipal"), t("colProfit"), t("colValue"), t("colCumulative")]
                                    : [t("colYear"), t("colPrincipal"), t("colProfit"), t("colValue"), t("colReturn")]
                                ).map((h, i) => (
                                    <th key={h} className={cn(
                                        "text-[11px] font-semibold tracking-[0.1em] text-neutral-600 dark:text-neutral-400",
                                        cn("py-2 sm:py-2.5 px-2.5 sm:px-3 whitespace-nowrap border-b", DIVIDE),
                                        i === 0 ? "text-left" : "text-right"
                                    )}>
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {shownRows.map((d, i, arr) => {
                                const profit = d.value - d.principal;
                                const rate = d.principal > 0 ? (d.value / d.principal - 1) * 100 : 0;
                                const tone = profit < 0 ? "text-[#b91c1c] dark:text-[#ef6a6a]" : "text-emerald-700 dark:text-[#2fa85a]";
                                const bottom = i === arr.length - 1;
                                /* 굵게는 "만기"라는 뜻이다 — 표를 접었을 때 앞줄에 찍히면 거짓말이 된다. */
                                const final = d.year === yearRows.length;
                                const cell = cn("py-2 sm:py-2.5 px-2.5 sm:px-3 border-b",
                                    bottom ? "border-neutral-200 dark:border-surface-dark-border" : DIVIDE);
                                return (
                                    <tr key={d.year} className={cn(final && "font-semibold")}>
                                        <td className={cn(cell, "text-neutral-600 dark:text-neutral-400")}>{t("yearCell", { year: d.year })}</td>
                                        {/* 그 해에 실제로 뽑힌 수익률 — 이 열이 있어야 "매년 다르다"가 보인다. */}
                                        {ranged && (
                                            <td className={cn(
                                                cell, NUM_CLS, "text-right",
                                                (d.rate ?? 0) < 0 ? "text-[#b91c1c] dark:text-[#ef6a6a]" : "text-neutral-700 dark:text-neutral-300"
                                            )}>
                                                {pct(d.rate ?? 0)}
                                            </td>
                                        )}
                                        <td className={cn(cell, NUM_CLS, "text-right")}>
                                            {Math.round(d.principal).toLocaleString("ko-KR")}
                                        </td>
                                        <td className={cn(cell, NUM_CLS, "text-right", tone)}>
                                            {Math.round(profit).toLocaleString("ko-KR")}
                                        </td>
                                        <td className={cn(cell, NUM_CLS, "text-right")}>
                                            {Math.round(d.value).toLocaleString("ko-KR")}
                                        </td>
                                        <td className={cn(cell, NUM_CLS, "text-right", tone)}>{pct(rate)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {yearRows.length > TABLE_PREVIEW && (
                    <button
                        type="button"
                        onClick={() => setTableOpen((v) => !v)}
                        aria-expanded={tableOpen}
                        className={cn(
                            "mt-2 w-full text-[11.5px] font-bold py-2.5 rounded-xl border",
                            "border-neutral-200 dark:border-surface-dark-border",
                            "bg-surface-card dark:bg-surface-dark-card text-neutral-600 dark:text-neutral-300",
                            "hover:border-brand/50 dark:hover:border-brand/60",
                            "focus:outline-none focus:ring-2 focus:ring-brand-ink", LIFT
                        )}
                    >
                        {tableOpen ? t("collapse") : t("moreYears", { count: yearRows.length - TABLE_PREVIEW })}
                    </button>
                )}

                </SecondarySection>

                {/* ── 저장한 계산 ───────────────────────────────── */}
                <SecondarySection title={t("history")} className="mt-4">
                <div className="mt-3 sm:mt-4">
                    <CalculatorHistory
                        detail={detail}
                        snapshot={() => ({
                            inputs: { ...inputs },
                            finalValue: result.final,
                            finalRate: result.cumret,
                            totalInvestment: result.principal,
                        })}
                        onLoad={(saved, savedDetail) => saveSettings(sanitize(saved as Partial<CalcInputs>), savedDetail)}
                    />
                </div>

                </SecondarySection>

                {/* ── 각주 ──────────────────────────────────────── */}
                <SecondarySection title={t("notesTitle")} className="mt-4">
                    <ol className="list-decimal pl-5 space-y-0.5 marker:font-mono">
                        {[
                            t("note0"), t("note1"), t("note2", { rate: TAX_RATE }), t("note3"),
                            t("note4"), t("note5"), t("note6"), t("note7"),
                        ].map((n) => (
                            <li key={n} className="text-[11.5px] text-neutral-600 dark:text-neutral-400 leading-[1.85]">
                                {n}
                            </li>
                        ))}
                    </ol>
                </SecondarySection>
                </section>
                </div>
            </div>
        </div>
    );
}
