
import { computeValueScore } from "./valueScore";
import {
    isDelisting, isHalted, isManaged, marketWarn,
    isCautionAdvised, isOverheated, trAmtEok, LOW_TR_AMT_EOK,
} from "./stockRisk";

export type Quadrant = "solid" | "trap" | "plain" | "weak";

export const SAFETY_LINE = 75;
export const VALUE_LINE = 50;

export function quadrantOf(value: number, safety: number): Quadrant {
    if (safety >= SAFETY_LINE) return value >= VALUE_LINE ? "solid" : "plain";
    return value >= VALUE_LINE ? "trap" : "weak";
}

export interface SolidityPoint {
    name: string;
    ticker: string;
    value: number;
    safety: number;
    quadrant: Quadrant;
}

export interface SolidityBreakdown {
    score: number;
    label: string;
    base: number;
    safety: number;
    points: SolidityPoint[];
    trapCount: number;
    riskCount: number;
    concentrationPenalty: number;
    topSector: { name: string; ratio: number } | null;
}

export function riskFactor(item: any): number {
    if (isDelisting(item) || isHalted(item)) return 0.3;

    const warn = marketWarn(item);
    if (isManaged(item) || warn === "투자위험") return 0.5;
    if (warn === "투자경고") return 0.7;
    if (isCautionAdvised(item) || isOverheated(item)) return 0.85;

    const v = trAmtEok(item);
    if (v !== null && v < LOW_TR_AMT_EOK) return 0.9;

    return 1;
}

function labelOf(score: number): string {
    if (score >= 70) return "매우 탄탄";
    if (score >= 50) return "탄탄";
    if (score >= 35) return "보통";
    return "보강 필요";
}

const MIN_FOR_CONCENTRATION = 4;

export function computeSolidity(items: any[]): SolidityBreakdown {
    if (!items?.length) {
        return {
            score: 0, label: labelOf(0), base: 0, safety: 0,
            points: [], trapCount: 0, riskCount: 0, concentrationPenalty: 0, topSector: null,
        };
    }

    const factors = items.map(riskFactor);
    const scores = items.map(i => computeValueScore(i).score);

    const base = Math.round(scores.reduce((a, s) => a + s, 0) / items.length);
    const adjusted = scores.reduce((a, s, idx) => a + s * factors[idx], 0) / items.length;
    const riskCount = factors.filter(f => f < 1).length;
    const safety = Math.round((factors.reduce((a, f) => a + f, 0) / items.length) * 100);

    const points: SolidityPoint[] = items.map((it, idx) => {
        const v = Math.round(scores[idx]);
        const s = Math.round(factors[idx] * 100);
        return {
            name: String(it?.stock_name ?? it?.name ?? it?.ticker ?? ""),
            ticker: String(it?.ticker ?? ""),
            value: v,
            safety: s,
            quadrant: quadrantOf(v, s),
        };
    });
    const trapCount = points.filter(p => p.quadrant === "trap").length;

    const sectors = items.map(i => String(i?.sector ?? "").trim()).filter(Boolean);
    let topSector: SolidityBreakdown["topSector"] = null;
    let concentrationPenalty = 0;

    if (sectors.length >= MIN_FOR_CONCENTRATION) {
        const counts = new Map<string, number>();
        for (const s of sectors) counts.set(s, (counts.get(s) ?? 0) + 1);
        const [name, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
        const ratio = n / sectors.length;
        topSector = { name, ratio };
        if (ratio > 0.5) concentrationPenalty = Math.round((ratio - 0.5) * 40);
    }

    const score = Math.max(0, Math.min(100, Math.round(adjusted) - concentrationPenalty));
    return {
        score, label: labelOf(score), base, safety,
        points, trapCount, riskCount, concentrationPenalty, topSector,
    };
}
