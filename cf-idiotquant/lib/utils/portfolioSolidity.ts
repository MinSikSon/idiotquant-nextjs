// 포트폴리오 탄탄함 지수.
//
// computeValueScore 는 "얼마나 싼가"(저평가)를 잰다. 탄탄함은 다른 질문이다 —
// 정리매매 종목만 담은 목록은 청산가치 대비 만점에 가깝게 싸지만 전혀 탄탄하지 않다.
// 폐지가 확정되면 주가가 먼저 무너져 오히려 저평가 점수가 올라가기 때문이다.
//
// 그래서 저평가 점수를 그대로 쓰지 않고, 실제로 회수할 수 있는지를 두 가지로 깎는다.
//   1) 종목별 거래상태 — 못 파는 종목은 장부상 가치가 있어도 탄탄함에 기여하지 못한다
//   2) 업종 쏠림     — 개별 종목이 아무리 좋아도 한 업종에 몰리면 같이 무너진다
//
// computeValueScore 자체는 건드리지 않는다. 카드 게임의 전투 스탯·카드 등급·업적이
// 모두 그 값에 걸려 있어서, 여기서 바꾸면 게임 밸런스가 통째로 흔들린다.

import { computeValueScore } from "./valueScore";
import {
    isDelisting, isHalted, isManaged, marketWarn,
    isCautionAdvised, isOverheated, trAmtEok, LOW_TR_AMT_EOK,
} from "./stockRisk";

/**
 * 좌표평면의 사분면.
 *  trap — 싼데 회수가 어렵다. NCAV 스크리너에서 가장 위험한 자리다.
 *         폐지가 확정되면 주가가 먼저 무너져 저평가 점수가 *올라가므로*,
 *         싸다는 이유만 보면 오히려 상위에 온다.
 */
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
    /** 위험 반영 전 평균 저평가 점수 — 좌표평면의 X. 얼마나 깎였는지도 이 값으로 보여준다 */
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
