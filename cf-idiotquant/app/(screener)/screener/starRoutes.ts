export const ROUTE_STARS = [
    { id: 'ncav.direct_start', condition: 'ncav', level: 1, x: -84.7, y: 7.4 },
    { id: 'ncav.direct_end', condition: 'ncav', level: 4, x: -139.7, y: 7.4 },
    { id: 'pbr.net_net', condition: 'pbr', level: 4, x: -107.9, y: 57.2 },
    { id: 'ncav.net_net_mid', condition: 'ncav', level: 6, x: -168, y: -2.9 },
    { id: 'ncav.net_net_end', condition: 'ncav', level: 9, x: -182.2, y: 50.2 },
    { id: 'per.direct_start', condition: 'per', level: 1, x: 77.8, y: -54.5 },
    { id: 'per.direct_end', condition: 'per', level: 6, x: 109.3, y: -99.6 },
    { id: 'per.quality_end', condition: 'per', level: 6, x: -109.5, y: -388.1 },
] as const;

export const ROUTE_EDGES = [
    ['root', 'ncav.direct_start'],
    ['ncav.direct_start', 'ncav.direct_end'],
    ['ncav.direct_start', 'pbr.net_net'],
    ['pbr.net_net', 'ncav.net_net_mid'],
    ['ncav.net_net_mid', 'ncav.net_net_end'],
    ['root', 'per.direct_start'],
    ['per.direct_start', 'per.direct_end'],
    ['roe.6', 'per.quality_end'],
] as const;

export const STRATEGY_ROUTES = {
    ncav: ['ncav.direct_start', 'ncav.direct_end'],
    graham_net_net: ['ncav.direct_start', 'pbr.net_net', 'ncav.net_net_mid', 'ncav.net_net_end'],
    low_per: ['per.direct_start', 'per.direct_end'],
    profitable_value: ['profit.1', 'roe.6', 'per.quality_end'],
} as const;

export const ROUTE_TERMINALS = {
    'ncav.direct_end': 'ncav',
    'ncav.net_net_end': 'graham_net_net',
    'per.direct_end': 'low_per',
    'per.quality_end': 'profitable_value',
} as const;
