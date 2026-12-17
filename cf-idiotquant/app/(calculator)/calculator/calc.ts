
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

/* ── 치는 중인 글자 ──────────────────────────────────────────────
 *
 * ── 왜 이 둘이 필요한가 ────────────────────────────────────────
 * 입력칸이 `value={숫자}` 에 `onChange={e => set(Number(e.target.value))}` 였다.
 * 한 글자 칠 때마다 숫자로 바꿔 `sanitize` 를 태우고 그 결과를 도로 칸에 그리는
 * 구조인데, **치는 중인 글자는 아직 숫자가 아니다.** 그래서 두 가지가 났다.
 *
 *   0 이 안 지워진다   마지막 숫자를 지우면 칸이 빈 글자가 되고 `Number("")` 는 0 이다.
 *                      그 0 이 다시 칸에 그려지니 **칸을 비울 수가 없다.** 500 을 치려면
 *                      먼저 0 을 지워야 하는데 그게 안 된다.
 *   01 이 된다         지울 수가 없으니 0 뒤에 이어 치게 된다. 게다가 친 글자의 숫자값이
 *                      지금 값과 같으면(`"00"` → 0) 리액트가 다시 그릴 것이 없다고 보고
 *                      **친 글자를 그대로 둔다.**
 *
 * 그래서 **치는 동안에는 글자를 그대로 들고 있고**(`NumberField` 의 draft), 숫자로
 * 읽히는 순간에만 값을 확정한다. 칸을 떠나면 확정된 숫자로 돌아온다.
 *
 * 판단을 화면에 두지 않는 이유는 늘 같다 — 여기 있으면 브라우저 없이 테스트가 된다.
 */

/**
 * 이 글자를 칸에 받아 줄 것인가. **빈 글자도 받는다** — 지우는 중이기 때문이다.
 *
 * `"-"` 와 `"7."` 처럼 **아직 숫자가 아닌 중간 상태도 받는다.** 이걸 막으면 음수나
 * 소수점을 칠 방법이 없다. 숫자로 확정하는 것은 `draftValue` 가 따로 본다.
 */
export function acceptsDraft(raw: string, allowNegative = false): boolean {
    return allowNegative ? /^-?\d*\.?\d*$/.test(raw) : /^\d*\.?\d*$/.test(raw);
}

/**
 * 지금 이 글자로 값을 확정할 수 있는가. 못 하면 `null` — **그때는 값을 안 건드린다.**
 *
 * `""`(지우는 중) · `"-"` · `"."` 가 그런 자리다. 여기서 0 을 돌려주면 처음의 그 고장이
 * 그대로 돌아온다 — 지우는 순간 0 이 확정되고, 그 0 이 칸에 그려진다.
 */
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
        // 씨앗은 화면에 안 보이지만 링크에는 실린다 — 깨진 값이 오면 1로 되돌린다.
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

/**
 * 간단 단계가 말없이 정해두는 값.
 *
 * 안 보이는 항목은 계산에서도 빠진다 — 화면에 없는 설정 때문에 숫자가 달라지면
 * 왜 이 값이 나오는지 알 길이 없다. 입력한 값 자체는 지우지 않아서, 상세로
 * 돌아오면 고쳐뒀던 조건이 그대로 살아 있다.
 */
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

/**
 * 월 단위로 걸어간다. 이자는 매월 발생하되 선택한 주기에만 원금에 편입된다 —
 * 주기 중간에 들어온 적립금도 그 달부터 이자를 만들기 때문에, 주기말 잔액에
 * 한 번 곱하는 방식보다 실제 적립식 상품에 가깝다.
 */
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
        // 원금이 한 번에 들어간 게 아니라 근사값이다 — 라벨을 '연평균' 으로만 적어 과신을 막는다.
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
        return `${sign}${eok.toLocaleString("ko-KR")}억${rest > 0 ? ` ${rest.toLocaleString("ko-KR")}만` : ""}원`; // i18n-ignore 한국어 표기, en·ja 는 wonIn
    }
    return `${sign}${abs.toLocaleString("ko-KR")}만원`; // i18n-ignore 한국어 표기, en·ja 는 wonIn
}

export const wonIn = (man: number, locale: Locale) => locale === "ko" ? won(man) : formatKrw(man * 10_000, locale);

export const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1)}%`;

// i18n-ignore 공유 스냅샷에 저장되는 한국어 원문. 화면은 calculator.period* 를 쓴다.
export const PERIOD_LABEL: Record<Periods, string> = { 1: "연", 2: "반기", 4: "분기", 12: "월" };

export function basisOf(inputs: CalcInputs): string {
    const how = inputs.method === "compound"
        ? `복리 · ${PERIOD_LABEL[inputs.periods]} 편입` // i18n-ignore 공유 스냅샷 원문
        : "단리"; // i18n-ignore 공유 스냅샷 원문
    const band = inputs.rateMode === "range"
        ? ` · 해마다 ${inputs.rateMin.toFixed(1)}~${inputs.rateMax.toFixed(1)}% 중 무작위` // i18n-ignore 공유 스냅샷 원문
        : "";
    return `${how} · ${inputs.tax ? "세후" : "세전"}${band}`; // i18n-ignore 공유 스냅샷 원문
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
