
import { localize } from "../i18n";

export interface Client {
    id: string;
    name: string;
    blurb: string;
    gain: number;
    loss: number;
    need: number;
    needBlind: number;
    purse: number;
}

export const CLIENTS: readonly Client[] = localize<Client, "name" | "blurb">("gameClients", "", ["name", "blurb"], [
    {
        id: "kim",
        gain: 1.4, loss: 1.4, need: 6, needBlind: 11, purse: 1.4,
    },
    {
        id: "mother",
        gain: 0.7, loss: 1.8, need: 5, needBlind: 5, purse: 0.6,
    },
    {
        id: "park",
        gain: 1.2, loss: 1, need: 5, needBlind: 12, purse: 0.8,
    },
    {
        id: "choi",
        gain: 0.6, loss: 0.6, need: 7, needBlind: 9, purse: 1.8,
    },
]);

export function needOf(client: Client, hadThesis: boolean): number {
    return hadThesis ? client.need : client.needBlind;
}


export const ENTRUST_BASE = 6_000_000;

export const ENTRUST_BY_ENERGY = 8_400_000;

/**
 * 근거를 못 댔는데도 받아 준 경우 맡기는 비율.
 *
 * **거절하지 않은 것과 믿는 것은 다르다.** 어머니는 언제나 받아 주지만 그렇다고 전 재산을
 * 내놓지는 않는다. 이 값이 1 이면 근거를 대는 이유가 에너지 하나로 줄어든다.
 */
export const BLIND_ENTRUST = 0.35;

/**
 * 이 사람이 이번에 맡기는 돈. **맡은 돈이 0 에서 시작하는 게임의 심장이다.**
 *
 * ── 에너지가 곧 운용 규모다 ────────────────────────────────
 * 예전에는 2,500만원이 판이 열릴 때 손에 쥐어져 있었고 에너지는 보수율만 정했다. 이제
 * 에너지는 **얼마를 굴리게 되는지**까지 정한다. 그래서 「근거를 대고 맞힌다 → 에너지가
 * 오른다 → 더 큰 돈을 맡는다 → 보수가 커진다 → 빚이 줄어든다」 가 한 줄로 닫힌다.
 *
 * 반대쪽도 닫힌다 — 알바로 연명하면 에너지가 말라 맡기는 돈이 바닥을 기고, 그러면
 * 영업으로 돌아올 자리도 없어진다. 버티기만 하는 전략이 공짜가 아닌 이유다.
 *
 * @param energy 지금 에너지(0~100).
 * @param hadThesis 근거를 대고 권했는가.
 */
export function entrustAmount(client: Client, energy: number, hadThesis: boolean): number {
    const t = Math.max(0, Math.min(100, energy)) / 100;
    const raw = (ENTRUST_BASE + ENTRUST_BY_ENERGY * t) * client.purse;
    return Math.floor(raw * (hadThesis ? 1 : BLIND_ENTRUST));
}

function hash32(s: string): number {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

export function clientAt(cycle: number, chapterId: string, turn: number, gone: readonly string[] = []): Client | null {
    const left = CLIENTS.filter(c => !gone.includes(c.id));
    if (left.length === 0) return null;
    const h = hash32(`${cycle}:${chapterId}:${turn}`);
    return left[h % left.length]!;
}
