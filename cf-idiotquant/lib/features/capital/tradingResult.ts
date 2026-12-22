const comparisonRules = {
    ncav_ratio: ["NCAV", ">"],
    min_per: ["PER", ">"],
    min_pbr: ["PBR", ">"],
    max_pbr: ["PBR", "≤"],
    min_eps: ["EPS", ">"],
    min_bps: ["BPS", ">"],
    portfolio_weight: ["%", "<"],
    exclude_call_warrants: ["", ""],
} as const;

export type RuleKey = keyof typeof comparisonRules;
export type RuleFailure = { key: RuleKey; actual: number | null; threshold: number | null };
export type LastResult = { at?: string; code?: string; msg?: string; failures?: RuleFailure[] };

export function failedRules(result?: LastResult): RuleFailure[] {
    if (result?.code !== "condition_fail") return [];
    if (Array.isArray(result.failures)) return result.failures.filter(item => item && Object.hasOwn(comparisonRules, item.key));

    const match = /^NCAV (-?\d+(?:\.\d+)?) ≤ 기준 (-?\d+(?:\.\d+)?)$/.exec(result.msg ?? "");
    if (!match || Number(match[1]) >= Number(match[2])) return [];
    return [{ key: "ncav_ratio", actual: Number(match[1]), threshold: Number(match[2]) }];
}

export function comparison(failure: RuleFailure, compact = false) {
    const { actual, threshold, key } = failure;
    const [metric, operator] = comparisonRules[key];
    const unit = key === "portfolio_weight" ? "%" : "";
    const delta = actual != null && threshold != null ? actual - threshold : NaN;
    const digits = compact ? 2 : 8;
    function format(value: number | null) {
        if (value == null || !Number.isFinite(value)) return "—";
        if (!compact && delta !== 0 && Math.abs(delta) < 1e-8) return String(value) + unit;
        return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: digits, useGrouping: false }) + unit;
    }
    let gap = "—";
    if (delta === 0) gap = "=";
    else if (Number.isFinite(delta)) {
        const sign = delta < 0 ? "−" : "+";
        const amount = Math.abs(delta);
        const magnitude = amount < 10 ** -digits ? amount.toExponential(1) + unit : format(amount);
        gap = sign + magnitude + (unit ? "p" : "");
    }
    return { metric, operator, actual: format(actual), threshold: format(threshold), gap };
}
