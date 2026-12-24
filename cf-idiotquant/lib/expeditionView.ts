import type { SavedScreenerBuild } from '@/app/(screener)/screener/savedBuild';
import type { ExpeditionMarket } from '@/lib/expedition';

export type ExpeditionLetter = { day: number; title: string; text: string };
type Pick = { market: ExpeditionMarket; ticker: string; name: string; change: number | null };
type Outline = { id: number; departedAt: number; name: string; form: string; conditions: string[]; build: SavedScreenerBuild | null };
export type ExpeditionJournal = {
    rows: (Pick & { out: boolean })[];
    average: number | null;
    market: ExpeditionMarket;
    index: { name: string; change: number } | null;
};
export type ExpeditionTripView = Outline & { day: number; days: number; home: boolean; letters: ExpeditionLetter[]; picks: Pick[] };
export type ExpeditionJournalView = Outline & { number: number } & ExpeditionJournal;
export type ExpeditionState = { trip: ExpeditionTripView | null; journals: ExpeditionJournalView[] };
