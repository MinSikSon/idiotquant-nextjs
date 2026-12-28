export const shellNamespaces = ['admin.debug', 'attendance', 'common', 'discovery', 'investmentBuild', 'login', 'nav', 'notFound', 'quickNavigation', 'search', 'searchGuide', 'sharing', 'strategies', 'theme', 'valuation'];

export const routeNamespaces = {
    admin: ['admin.billing', 'admin.dashboard', 'admin.home', 'admin.mailing', 'admin.openDart', 'admin.shell', 'admin.tickerMap', 'admin.trading', 'billing', 'planPicker'],
    analyze: ['admin.logo', 'analysis', 'analysisIntro', 'finance', 'financialLabels', 'legal.dataSources.sources', 'metrics', 'risk', 'statementTable', 'stockLikeStats'],
    balance: ['balance', 'balanceAccount', 'balanceActivity', 'balanceBroker', 'balanceFunding', 'balanceGroupStrategy', 'balanceHoldings', 'balanceQuantRule', 'balanceRebalance', 'balanceStockList', 'balanceTrading', 'balanceView', 'balanceWeight', 'portfolio'],
    build: ['sharedBuild'],
    calculator: ['calculator'],
    compare: ['compare'],
    game: ['gameDesk', 'gameUi'],
    home: ['faq', 'mailingOnboarding', 'mailingPreview', 'marketTicker', 'planPicker'],
    ledger: ['ledger'],
    legal: ['legal.nav'],
    profile: ['balanceTrading.review', 'billing', 'planPicker', 'profile'],
    screener: ['admin.logo', 'analysis', 'assetRatios', 'expedition', 'home', 'liquidity', 'mailingSettings', 'screener', 'watchlist'],
    share: ['analysis', 'calculator', 'finance', 'financialLabels', 'metrics', 'share'],
    watchlist: ['admin.logo', 'analysis', 'home', 'liquidity', 'watchlist'],
} satisfies Record<string, string[]>;

export type MessageRoute = keyof typeof routeNamespaces;

type Tree = { [key: string]: unknown };

const isTree = (value: unknown): value is Tree => typeof value === 'object' && value !== null && !Array.isArray(value);

export function mergeMessages(base: object, extra: object): Tree {
    const merged: Tree = { ...base };
    for (const [key, value] of Object.entries(extra)) {
        const current = merged[key];
        merged[key] = isTree(current) && isTree(value) ? mergeMessages(current, value) : value;
    }
    return merged;
}

export function pickMessages(messages: object, namespaces: readonly string[]): Tree {
    return namespaces.reduce<Tree>((picked, namespace) => {
        const path = namespace.split('.');
        const value = path.reduce<unknown>((node, key) => isTree(node) ? node[key] : undefined, messages);
        return mergeMessages(picked, path.reduceRight<unknown>((node, key) => ({ [key]: node }), value) as Tree);
    }, {});
}
