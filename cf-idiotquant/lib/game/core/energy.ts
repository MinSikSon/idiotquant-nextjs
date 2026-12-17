
import { gameT } from "../i18n";
import type { Client } from "./clients";

export const ENERGY_DECAY = 2;

export const ENERGY_PERSUADED = 2;

export const ENERGY_GAIN_WITH_THESIS = 8;
export const ENERGY_LOSS_WITH_THESIS = 4;
export const ENERGY_LOSS_BLIND = 15;

export interface Settlement {
    hadThesis: boolean;
    gained: boolean;
    client: Client;
}

export function energyDelta(s: Settlement): number {
    if (s.hadThesis) {
        return s.gained
            ? Math.round(ENERGY_GAIN_WITH_THESIS * s.client.gain)
            : -Math.round(ENERGY_LOSS_WITH_THESIS * s.client.loss);
    }
    return s.gained ? 0 : -Math.round(ENERGY_LOSS_BLIND * s.client.loss);
}

export function energyReason(s: Settlement): string {
    const t = gameT("game");
    if (s.hadThesis) return t(s.gained ? "energyReason.thesisGain" : "energyReason.thesisLoss");
    return t(s.gained ? "energyReason.blindGain" : "energyReason.blindLoss");
}

export function clampEnergy(v: number, max = 100): number {
    return Math.max(0, Math.min(max, Math.round(v)));
}

export function decay(energy: number): number {
    return clampEnergy(energy - ENERGY_DECAY);
}


/**
 * 한 챕터가 끝나고 받는 보수. **이것만이 빚을 줄인다.**
 *
 * 여기 없던 규칙이다. 그래서 `endChapter` 는 이자를 곱하고 `debtOnEnd` 를 더하기만 했고,
 * **빚을 줄이는 코드가 게임 어디에도 없었다.** `endReasonOf` 의 `debtCleared` 는 도달할 수
 * 없었고, 그래서 「빚을 다 갚으면 루프가 끝난다」는 규칙이 말로만 있었다. 판은 언제나
 * 자본잠식·소진·빚 남음 셋 중 하나로 끝났고, 끝없이 회귀했다.
 *
 * ── 왜 에너지에 비례하나 ───────────────────────────────────
 * 맡은 돈은 고객 것이다. 그 돈으로 내 빚을 갚을 수는 없다. 갚는 것은 **내가 받은 보수**이고,
 * 보수는 내가 그 자리에 서 있을 수 있었느냐에 달렸다. 기력이 남은 사람이 설명을 하고,
 * 설명을 한 사람이 보수를 받는다. 그래서 이 게임에서 에너지는 목숨이면서 동시에
 * **빚을 갚는 속도**다 — 근거를 대고 벌어야 루프를 벗어난다는 논지가 여기서 닫힌다.
 *
 * 손해를 본 챕터에는 보수가 없다. 마이너스 보수를 받지는 않는다.
 *
 * @param profit 이번 챕터에서 늘어난 자산. 0 이하면 보수도 0.
 * @param energy 챕터가 끝났을 때의 에너지(0~100).
 */
export function advisoryFee(profit: number, energy: number): number {
    if (profit <= 0) return 0;
    return Math.floor(profit * feeRate(energy));
}

export function feeRate(energy: number): number {
    const t = Math.max(0, Math.min(ENERGY_MAX_FOR_FEE, energy)) / ENERGY_MAX_FOR_FEE;
    return FEE_BASE + FEE_BY_ENERGY * t;
}

export const FEE_BASE = 0.30;
export const FEE_BY_ENERGY = 0.45;
const ENERGY_MAX_FOR_FEE = 100;
