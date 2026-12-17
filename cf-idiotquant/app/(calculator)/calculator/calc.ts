
import { formatKrw } from "@/i18n/money";
import type { Locale } from "@/i18n/locales";

export type Method = "compound" | "simple";
export type Periods = 1 | 2 | 4 | 12;
export type Detail = "simple" | "detailed";

export type RateMode = "fixed" | "range";

export interface CalcInputs {
    target: number;
    initial: number;
    monthly: number;
    rate: number;
    years: number;
    method: Method;
    periods: Periods;
    tax: boolean;
    inflation: number;
    usdChange: number;
    goldChange: number;
    krwM2Growth: number;
    usdM2Growth: number;

    rateMode: RateMode;
    rateMin: number;
    rateMax: number;
    seed: number;
}

export const TAX_RATE = 15.4;

export const DEFAULTS: CalcInputs = {
    target: 0,
    initial: 1000,
    monthly: 50,
    rate: 7,
    years: 20,
    method: "compound",
    periods: 12,
    tax: true,
    inflation: 2.5,
    usdChange: 0,
    goldChange: 0,
    krwM2Growth: 0,
    usdM2Growth: 0,
    rateMode: "fixed",
    rateMin: 0,
    rateMax: 14,
    seed: 1,
};

const LIMITS: Record<"initial" | "monthly" | "rate" | "years" | "inflation" | "usdChange" | "goldChange" | "krwM2Growth" | "usdM2Growth", [number, number]> = {
    initial: [0, 1_000_000],
    monthly: [0, 10_000],
    rate: [-50, 100],
    years: [1, 60],
    inflation: [0, 20],
    usdChange: [-90, 200],
    goldChange: [-90, 200],
    krwM2Growth: [-90, 200],
    usdM2Growth: [-90, 200],
};

const clamp = (v: number, [min, max]: [number, number], fallback: number) =>
    Math.min(max, Math.max(min, Number.isFinite(v) ? v : fallback));


export function acceptsDraft(raw: string, allowNegative = false): boolean {
    return allowNegative ? /^-?\d*\.?\d*$/.test(raw) : /^\d*\.?\d*$/.test(raw);
}

export function draftValue(raw: string): number | null {
    if (raw.trim() === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
}

export function trimLeadingZero(raw: string): string {
    return raw.replace(/^(-?)0+(\d)/, "$1$2");
}

export function sanitize(raw: Partial<CalcInputs>): CalcInputs {
    const base = { ...DEFAULTS, ...raw };

    const lo = clamp(Number(base.rateMin), LIMITS.rate, DEFAULTS.rateMin);
    const hi = clamp(Number(base.rateMax), LIMITS.rate, DEFAULTS.rateMax);

    return {
        ...base,
        target: clamp(Number(base.target), [0, 100_000_000_000], DEFAULTS.target),
        rateMode: base.rateMode === "range" ? "range" : "fixed",
        rateMin: Math.min(lo, hi),
        rateMax: Math.max(lo, hi),
        seed: Number.isFinite(Number(base.seed)) ? Math.abs(Math.floor(Number(base.seed))) || 1 : 1,
        initial: clamp(Number(base.initial), LIMITS.initial, DEFAULTS.initial),
        monthly: clamp(Number(base.monthly), LIMITS.monthly, DEFAULTS.monthly),
        rate: clamp(Number(base.rate), LIMITS.rate, DEFAULTS.rate),
        years: Math.round(clamp(Number(base.years), LIMITS.years, DEFAULTS.years)),
        inflation: clamp(Number(base.inflation), LIMITS.inflation, DEFAULTS.inflation),
        usdChange: clamp(Number(base.usdChange), LIMITS.usdChange, DEFAULTS.usdChange),
        goldChange: clamp(Number(base.goldChange), LIMITS.goldChange, DEFAULTS.goldChange),
        krwM2Growth: clamp(Number(base.krwM2Growth), LIMITS.krwM2Growth, DEFAULTS.krwM2Growth),
        usdM2Growth: clamp(Number(base.usdM2Growth), LIMITS.usdM2Growth, DEFAULTS.usdM2Growth),
        method: base.method === "simple" ? "simple" : "compound",
        periods: ([1, 2, 4, 12] as const).includes(base.periods as Periods) ? base.periods : 12,
        tax: Boolean(base.tax),
    };
}

export function maskDetail(inputs: CalcInputs, detail: Detail): CalcInputs {
    if (detail === "detailed") return inputs;
    return { ...inputs, method: "compound", periods: 12, tax: true, inflation: 0, usdChange: 0, goldChange: 0, krwM2Growth: 0, usdM2Growth: 0 };
}

export interface YearRow {
    year: number;
    principal: number;
    value: number;
    rate?: number;
}


function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function yearlyRates(inputs: CalcInputs): number[] {
    const { years, rateMode, rate, rateMin, rateMax, seed } = inputs;
    if (rateMode !== "range") return Array.from({ length: years }, () => rate);

    const next = rng(seed);
    const span = rateMax - rateMin;
    return Array.from({ length: years }, () => Math.round((rateMin + next() * span) * 10) / 10);
}

export interface CalcResult {
    rows: YearRow[];
    final: number;
    principal: number;
    profit: number;
    cumret: number;
    cagr: number;
    real: number;
    taxPaid: number;
    valueComparison: {
        krw: number;
        usd: number;
        gold: number;
    };
    moneySupplyComparison: {
        krw: number;
        usd: number;
    };
}

function holdingValue(initial: number, monthly: number, years: number, annualFactor: number): number {
    const monthlyFactor = Math.pow(annualFactor, 1 / 12);
    let value = initial;
    for (let m = 0; m < years * 12; m++) value = (value + monthly) * monthlyFactor;
    return value;
}

export function simulate(inputs: CalcInputs): CalcResult {
    const { initial, monthly, years, method, periods, tax, inflation, usdChange, goldChange, krwM2Growth, usdM2Growth } = inputs;

    const months = years * 12;
    const step = 12 / periods;
    const rates = yearlyRates(inputs);

    let principal = initial;
    let balance = initial;
    let simpleInterest = 0;
    let pending = 0;
    let taxPaid = 0;

    const rows: YearRow[] = [{ year: 0, principal: initial, value: initial }];

    for (let m = 1; m <= months; m++) {
        principal += monthly;
        if (method === "compound") balance += monthly;

        const r = rates[Math.floor((m - 1) / 12)] / 100;

        pending += (method === "compound" ? balance : principal) * r / 12;

        if (m % step === 0) {
            let credited = pending;
            if (tax && credited > 0) {
                const t = credited * (TAX_RATE / 100);
                taxPaid += t;
                credited -= t;
            }
            if (method === "compound") balance += credited;
            else simpleInterest += credited;
            pending = 0;
        }

        if (m % 12 === 0) {
            rows.push({
                year: m / 12,
                principal,
                value: method === "compound" ? balance : principal + simpleInterest,
                rate: rates[m / 12 - 1],
            });
        }
    }

    const last = rows[rows.length - 1];
    const profit = last.value - last.principal;

    return {
        rows,
        final: last.value,
        principal: last.principal,
        profit,
        cumret: last.principal > 0 ? (last.value / last.principal - 1) * 100 : 0,
        cagr: last.principal > 0 && last.value > 0
            ? (Math.pow(last.value / last.principal, 1 / years) - 1) * 100
            : 0,
        real: last.value / Math.pow(1 + inflation / 100, years),
        taxPaid,
        valueComparison: {
            krw: holdingValue(initial, monthly, years, 1 + inflation / 100),
            usd: holdingValue(initial, monthly, years, 1 + usdChange / 100),
            gold: holdingValue(initial, monthly, years, (1 + usdChange / 100) * (1 + goldChange / 100)),
        },
        moneySupplyComparison: {
            krw: holdingValue(initial, monthly, years, 1 + krwM2Growth / 100),
            usd: holdingValue(initial, monthly, years, (1 + usdChange / 100) * (1 + usdM2Growth / 100)),
        },
    };
}


export function won(man: number): string {
    const v = Math.round(man);
    const sign = v < 0 ? "−" : "";
    const abs = Math.abs(v);
    const eok = Math.floor(abs / 10000);
    const rest = abs % 10000;

    if (eok > 0) {
        return `${sign}${eok.toLocaleString("ko-KR")}억${rest > 0 ? ` ${rest.toLocaleString("ko-KR")}만` : ""}원`;
    }
    return `${sign}${abs.toLocaleString("ko-KR")}만원`;
}

export const wonIn = (man: number, locale: Locale) => locale === "ko" ? won(man) : formatKrw(man * 10_000, locale);

export const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}%`;

export const PERIOD_LABEL: Record<Periods, string> = { 1: "연", 2: "반기", 4: "분기", 12: "월" };

export function basisOf(inputs: CalcInputs): string {
    const how = inputs.method === "compound"
        ? `복리 · ${PERIOD_LABEL[inputs.periods]} 편입`
        : "단리";
    const band = inputs.rateMode === "range"
        ? ` · 해마다 ${inputs.rateMin.toFixed(1)}~${inputs.rateMax.toFixed(1)}% 중 무작위`
        : "";
    return `${how} · ${inputs.tax ? "세후" : "세전"}${band}`;
}


export function serialize(inputs: CalcInputs, detail: Detail): string {
    const p = new URLSearchParams();
    (Object.keys(DEFAULTS) as (keyof CalcInputs)[]).forEach((k) => p.set(k, String(inputs[k])));
    p.set("detail", detail);
    return p.toString();
}

export function parse(params: URLSearchParams): { inputs: CalcInputs; detail: Detail } | null {
    const has = (Object.keys(DEFAULTS) as string[]).some((k) => params.get(k) !== null);
    if (!has) return null;

    const num = (k: keyof CalcInputs) => {
        const v = params.get(k);
        return v === null || v.trim() === "" ? undefined : Number(v);
    };

    return {
        inputs: sanitize({
            target: num("target"),
            initial: num("initial"),
            monthly: num("monthly"),
            rate: num("rate"),
            years: num("years"),
            inflation: num("inflation"),
            usdChange: num("usdChange"),
            goldChange: num("goldChange"),
            krwM2Growth: num("krwM2Growth"),
            usdM2Growth: num("usdM2Growth"),
            method: (params.get("method") as Method) ?? undefined,
            periods: (Number(params.get("periods")) as Periods) || undefined,
            tax: params.get("tax") === null ? undefined : params.get("tax") === "true",
            rateMode: (params.get("rateMode") as RateMode) ?? undefined,
            rateMin: num("rateMin"),
            rateMax: num("rateMax"),
            seed: num("seed"),
        }),
        detail: params.get("detail") === "detailed" ? "detailed" : "simple",
    };
}
