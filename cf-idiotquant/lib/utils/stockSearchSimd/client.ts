import { decodeBalanceSimdStockSearch, decodeSimdStockSearch, type SimdExports, type SimdStockSearch } from './index';

export { isBalanceStockOption } from './index';

let modulePromise: Promise<WebAssembly.Module> | undefined;

function loadModule() {
    return modulePromise ??= fetch('/data/stock-search-v1.wasm').then(response => {
        if (!response.ok) throw new Error('Stock search module unavailable');
        return response.arrayBuffer();
    }).then(bytes => WebAssembly.compile(bytes)).catch(error => {
        modulePromise = undefined;
        throw error;
    });
}

function createStockSearchStore<T extends SimdStockSearch>(
    asset: string,
    decode: (exports: SimdExports, data: ArrayBuffer) => T,
    releaseWhenIdle = false,
) {
    let search: T | undefined;
    let loading: Promise<void> | undefined;
    const listeners = new Set<() => void>();
    return {
        getSnapshot: () => search,
        subscribe(listener: () => void) {
            listeners.add(listener);
            if (!search && typeof WebAssembly !== 'undefined' && typeof DecompressionStream !== 'undefined') {
                loading ??= Promise.all([
                    loadModule().then(module => WebAssembly.instantiate(module)),
                    fetch(asset).then(response => {
                        if (!response.ok || !response.body) throw new Error('Stock search index unavailable');
                        return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
                    }),
                ]).then(([instance, packed]) => {
                    loading = undefined;
                    if (releaseWhenIdle && !listeners.size) return;
                    search = decode(instance.exports as SimdExports, packed);
                    for (const notify of listeners) notify();
                }, () => { loading = undefined; }).catch(() => {});
            }
            return () => {
                listeners.delete(listener);
                if (releaseWhenIdle && !listeners.size) search = undefined;
            };
        },
    };
}

const full = createStockSearchStore('/data/stock-search-v1.bin.gz', decodeSimdStockSearch);
export const getSimdStockSearch = full.getSnapshot;
export const subscribeToSimdStockSearch = full.subscribe;
export const getNoSimdStockSearch = () => undefined;
export const balanceSimdStockSearch = {
    KR: createStockSearchStore('/data/balance-stock-search-kr-v1.bin.gz', decodeBalanceSimdStockSearch, true),
    US: createStockSearchStore('/data/balance-stock-search-us-v1.bin.gz', decodeBalanceSimdStockSearch, true),
};
