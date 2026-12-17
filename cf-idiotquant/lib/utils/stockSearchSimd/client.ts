import { decodeSimdStockSearch, type SimdExports, type SimdStockSearch } from './index';

let search: SimdStockSearch | undefined;
let loading: Promise<void> | undefined;
const listeners = new Set<() => void>();

export const getSimdStockSearch = () => search;
export const getNoSimdStockSearch = () => undefined;

export function subscribeToSimdStockSearch(listener: () => void) {
    listeners.add(listener);
    if (typeof WebAssembly !== 'undefined' && typeof DecompressionStream !== 'undefined') {
        loading ??= Promise.all([
            fetch('/data/stock-search-v1.wasm').then(response => {
                if (!response.ok) throw new Error('Stock search module unavailable');
                return response.arrayBuffer();
            }).then(bytes => WebAssembly.instantiate(bytes)),
            fetch('/data/stock-search-v1.bin.gz').then(response => {
                if (!response.ok || !response.body) throw new Error('Stock search index unavailable');
                return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
            }),
        ]).then(([{ instance }, packed]) => {
            search = decodeSimdStockSearch(instance.exports as SimdExports, packed);
            for (const listener of listeners) listener();
        }).catch(() => {});
    }
    return () => { listeners.delete(listener); };
}
