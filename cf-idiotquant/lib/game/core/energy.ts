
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
