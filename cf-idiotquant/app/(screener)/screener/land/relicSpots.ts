import type { CollectionStrategy } from '../discovery';
import type { LandId, Point } from './grid';
import { isSea, isSpecial, landMiddle } from './realm';

type Home = { land: LandId; right: number; down: number };
export type RelicSpot = Point & { id: CollectionStrategy; land: LandId };

const BESIDE = { right: -43, down: 39 };
const HOMES: Record<CollectionStrategy, Home> = {
    quality_value: { land: 'root', right: -44, down: 112 },
    balanced_value: { land: 'root', right: 46, down: 108 },
    ncav: { land: 'ncav.1', right: 42, down: 39 },
    graham_net_net: { land: 'ncav.2', right: -43, down: 39 },
    near_ncav: { land: 'pbr.4', ...BESIDE },
    low_pbr: { land: 'pbr.1', right: -42, down: 32 },
    margin_of_safety: { land: 'pbr.2', right: -40, down: 41 },
    extreme_value: { land: 'pbr.3', right: -43, down: 34 },
    low_per: { land: 'per.1', right: -43, down: 39 },
    graham_number: { land: 'graham.1', right: 38, down: 41 },
    profitable_value: { land: 'profit.1', right: 43, down: 39 },
    s_rim: { land: 'roe.1', right: -43, down: 39 },
    high_return_value: { land: 'roe.2', right: -42, down: 39 },
    asset_quality: { land: 'roe.5', ...BESIDE },
    magic_formula: { land: 'roe.6', ...BESIDE },
    contrarian_value: { land: 'mktcap.2', right: -43, down: 39 },
    profitable_bottom: { land: 'w52.1', right: 43, down: 39 },
    defensive_value: { land: 'clean.1', right: 36, down: 41 },
    cash_quality: { land: 'cash.1', right: -43, down: 39 },
};

export function relicSpots(found: readonly CollectionStrategy[], lands: readonly LandId[]): RelicSpot[] {
    const owned = new Set<LandId>(['root', ...lands]), isHome = (id: CollectionStrategy) => owned.has(HOMES[id].land);
    const taken = new Set(found.filter(isHome).map(id => HOMES[id].land)), free = lands.filter(land => land !== 'root' && !taken.has(land) && !isSea(land) && !isSpecial(land));
    return found.flatMap((id): RelicSpot[] => {
        const spare = isHome(id) ? null : free.shift();
        if (spare === undefined) return [];
        const { land, right, down } = spare ? { land: spare, ...BESIDE } : HOMES[id], middle = landMiddle(land);
        return [{ id, land, x: Math.round(middle.x + right), y: Math.round(middle.y + down) }];
    });
}
