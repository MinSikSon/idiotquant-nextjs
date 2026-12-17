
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

export const BLIND_ENTRUST = 0.35;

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
