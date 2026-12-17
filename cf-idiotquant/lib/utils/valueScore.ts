
export type ValueTone = "legend" | "treasure" | "diamond" | "gold" | "silver" | "bronze" | "iron" | "raw" | "clay" | "explore";

export interface ValuePart {
  key: "ncav" | "pbr" | "per" | "roe";
  label: string;
  weight: number;
  available: boolean;
  valueStr: string;
  sub: number;
  raw: number;
  higherBetter: boolean;
}

export interface ValueScore {
  score: number;
  grade: "SS" | "S" | "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H";
  medal: string;
  label: string;
  tone: ValueTone;
  parts: ValuePart[];
}

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const num = (v: unknown) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : NaN;
};

export function computeValueScore(item: any): ValueScore {
  const ncav = num(item?.ncav_ratio);
  const pbr = num(item?.pbr);
  const per = num(item?.per);
  const eps = num(item?.eps);
  const bps = num(item?.bps);
  const roe = bps > 0 && Number.isFinite(eps) ? (eps / bps) * 100 : NaN;

  // 값이 존재하면(finite) 계산에 포함. 음수/0(적자 PER·음수 PBR·자본잠식 등)은 "제외"가 아니라
  // 서브점수 0으로 페널티 — 나쁜 펀더멘털이 빠지면서 점수가 부풀려지는 문제를 막는다.
  // 값이 아예 없을(NaN) 때만 제외하고 남은 가중치로 정규화한다.
  const parts: ValuePart[] = [
    {
      key: "ncav", label: "NCAV", weight: 0.40,               // 1.5x↑ 만점
      available: Number.isFinite(ncav),
      sub: ncav > 0 ? clamp01((ncav - 0.3) / (1.5 - 0.3)) : 0,
      raw: ncav, higherBetter: true,                          // 음수도 그대로 비교(높을수록 유리라 자연스럽게 정렬됨)
      valueStr: Number.isFinite(ncav) ? `${ncav.toFixed(2)}x` : "—",
    },
    {
      key: "pbr", label: "PBR", weight: 0.25,                 // 0.3↓ 만점, 음수(자본잠식)는 0점
      available: Number.isFinite(pbr),
      sub: pbr > 0 ? clamp01((1.5 - pbr) / (1.5 - 0.3)) : 0,
      raw: pbr > 0 ? pbr : Infinity, higherBetter: false,     // 0 이하(자본잠식)는 "낮을수록 유리"에서 항상 지도록 +∞로
      valueStr: Number.isFinite(pbr) ? pbr.toFixed(2) : "—",
    },
    {
      key: "per", label: "PER", weight: 0.20,                 // 5↓ 만점, 적자(음수)는 0점
      available: Number.isFinite(per),
      sub: per > 0 ? clamp01((20 - per) / (20 - 5)) : 0,
      raw: per > 0 ? per : Infinity, higherBetter: false,     // 0 이하(적자)는 항상 지도록 +∞로
      valueStr: Number.isFinite(per) ? per.toFixed(1) : "—",
    },
    {
      key: "roe", label: "ROE", weight: 0.15,                 // 18%↑ 만점, 자본잠식(bps≤0)·적자는 0점
      available: Number.isFinite(eps) && Number.isFinite(bps) && bps !== 0,
      sub: bps > 0 ? clamp01((roe - 3) / (18 - 3)) : 0,
      raw: bps > 0 ? roe : -Infinity, higherBetter: true,     // 자본잠식(bps<0)은 항상 지도록 -∞로
      valueStr: bps > 0 ? `${roe.toFixed(1)}%` : (Number.isFinite(bps) && bps < 0 ? "자본잠식" : "—"),
    },
  ];

  const avail = parts.filter(p => p.available);
  const wsum = avail.reduce((a, p) => a + p.weight, 0);
  const score = wsum > 0 ? Math.round((avail.reduce((a, p) => a + p.weight * p.sub, 0) / wsum) * 100) : 0;

  return { score, ...tier(score), parts };
}

function tier(score: number): Omit<ValueScore, "score" | "parts"> {
  if (score >= 90) return { grade: "SS", medal: "👑", label: "전설", tone: "legend" };
  if (score >= 80) return { grade: "S", medal: "🏆", label: "보물", tone: "treasure" };
  if (score >= 70) return { grade: "A", medal: "💎", label: "다이아", tone: "diamond" };
  if (score >= 62) return { grade: "B", medal: "🥇", label: "금", tone: "gold" };
  if (score >= 54) return { grade: "C", medal: "🥈", label: "은", tone: "silver" };
  if (score >= 46) return { grade: "D", medal: "🥉", label: "동", tone: "bronze" };
  if (score >= 38) return { grade: "E", medal: "🔩", label: "철", tone: "iron" };
  if (score >= 30) return { grade: "F", medal: "🪨", label: "원석", tone: "raw" };
  if (score >= 20) return { grade: "G", medal: "🟤", label: "흙", tone: "clay" };
  return { grade: "H", medal: "🧭", label: "탐색", tone: "explore" };
}
