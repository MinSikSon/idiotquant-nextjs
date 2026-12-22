import type { RankStep } from './discovery';

export type RaceMove = 'new' | 'up' | 'drop' | 'rest';
export type RaceLine = { ticker: string; name: string; ranks: (number | null)[]; move: RaceMove; shift: number | null };

const BIG_JUMP = 3;

const moveOf = (before: number | null, after: number | null): RaceMove =>
    before === null ? after === null ? 'rest' : 'new'
        : after === null ? 'drop'
        : before - after >= BIG_JUMP ? 'up' : 'rest';

export function raceLines(steps: RankStep[]): RaceLine[] {
    const names = new Map(steps.flatMap(step => step.stocks.map(stock => [stock.ticker, stock.name] as const)));
    return [...names].map(([ticker, name]) => {
        const ranks = steps.map(step => {
            const index = step.stocks.findIndex(stock => stock.ticker === ticker);
            return index < 0 ? null : index + 1;
        });
        const [before, after] = ranks.slice(-2);
        return { ticker, name, ranks, move: moveOf(before, after), shift: before !== null && after !== null ? before - after : null };
    });
}

export function raceHeadline(steps: RankStep[]) {
    const lines = raceLines(steps);
    const last = steps.length - 1;
    const risers = lines.flatMap(({ ticker, name, ranks, shift }) =>
        shift !== null && shift > 0 ? [{ ticker, name, shift, from: ranks[last - 1]!, to: ranks[last]! }] : []);
    const entrants = lines.filter(line => line.move === 'new');
    return {
        riser: risers.sort((a, b) => b.shift - a.shift || a.to - b.to)[0],
        fresh: entrants.sort((a, b) => a.ranks[last]! - b.ranks[last]!)[0],
    };
}
