import type { BuildRanks } from '@/lib/buildRanks';

export type Statement = { sql: string; params?: string[] };

export const CREATE_BUILD_RANKS = `CREATE TABLE IF NOT EXISTS build_ranks (
    country TEXT NOT NULL,
    as_of TEXT NOT NULL,
    size INTEGER NOT NULL,
    from_month TEXT NOT NULL,
    to_month TEXT NOT NULL,
    builds INTEGER NOT NULL,
    everyone REAL NOT NULL,
    marks TEXT NOT NULL,
    PRIMARY KEY (country, as_of, size, from_month, to_month)
)`;

export const lastStoredDay = (country: string): Statement =>
    ({ sql: 'SELECT MAX(as_of) AS as_of FROM build_ranks WHERE country = ?', params: [country] });

export function storeBuildRanks(country: string, asOf: string, ranks: BuildRanks[]): Statement[] {
    const rows = ranks.flatMap(({ size, builds, periods }) => periods.map(period => ({ size, builds, ...period })));
    return [
        {
            sql: `INSERT OR REPLACE INTO build_ranks (country, as_of, size, from_month, to_month, builds, everyone, marks)
                SELECT ?, ?, json_extract(value, '$.size'), json_extract(value, '$.from'), json_extract(value, '$.to'),
                    json_extract(value, '$.builds'), json_extract(value, '$.everyone'), json_extract(value, '$.marks') FROM json_each(?)`,
            params: [country, asOf, JSON.stringify(rows)],
        },
        { sql: 'DELETE FROM build_ranks WHERE country = ? AND as_of <> ?', params: [country, asOf] },
    ];
}
