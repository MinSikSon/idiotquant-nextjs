import { disassembleHangul } from '../stockSuggestions.ts';

export const SHORT_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
export const MAX_SUGGESTIONS = 10;
export const SHORT_ROW_SIZE = MAX_SUGGESTIONS + 1;
export const NO_TICKER = 65535;
export const SHORT_TABLE_SIZE = SHORT_ALPHABET.length * (SHORT_ALPHABET.length + 1) * SHORT_ROW_SIZE;
export const INDEX_MAGIC = 0x31515349;
export const INDEX_HEADER_BYTES = 16;

export type SimdExports = {
    memory: WebAssembly.Memory;
    scanMasked(
        records: number, count: number, lower: number, lowerLength: number,
        disassembled: number, disassembledLength: number, initialsOnly: number,
        output: number, signatures: number, lowerMask: number, disassembledMask: number,
    ): void;
};

export interface SimdStockSearchResult {
    suggestions: string[];
    exactTicker?: string;
}

export type SimdStockSearch = (query: string) => SimdStockSearchResult;

export function queryMask(text: string) {
    let mask = 0;
    for (let i = 1; i < text.length; i++) {
        const pair = (text.charCodeAt(i - 1) << 16) | text.charCodeAt(i);
        const mixed = Math.imul(pair ^ (pair >>> 13), 0x9e3779b1);
        mask |= 1 << (mixed >>> 27);
    }
    return mask;
}

export function shortQueryOffset(query: string) {
    if (!query || query.length > 2) return -1;
    const first = SHORT_ALPHABET.indexOf(query[0]);
    if (first < 0) return -1;
    if (query.length === 1) return first * SHORT_ROW_SIZE;
    const second = SHORT_ALPHABET.indexOf(query[1]);
    if (second < 0) return -1;
    return ((first + 1) * SHORT_ALPHABET.length + second) * SHORT_ROW_SIZE;
}

export function createSimdStockSearch(
    { memory, scanMasked }: SimdExports,
    packed: Uint8Array,
    records: number,
    count: number,
    titles: readonly string[],
    shortcuts?: Uint16Array,
): SimdStockSearch {
    const signatures = records + count * 8;
    const output = packed.byteLength;
    const queryPtr = (output + titles.length + 1) & ~1;
    const reserve = (bytes: number) => {
        if (bytes > memory.buffer.byteLength) memory.grow(Math.ceil((bytes - memory.buffer.byteLength) / 65536));
    };
    reserve(queryPtr + 256);
    new Uint8Array(memory.buffer, 0, output).set(packed);

    return (query) => {
        const lower = query.trim().toLowerCase();
        if (!lower) return { suggestions: [], exactTicker: undefined };

        const offset = shortQueryOffset(lower);
        if (shortcuts && offset >= 0) {
            const suggestions: string[] = [];
            for (let i = 0; i < MAX_SUGGESTIONS && shortcuts[offset + i] !== NO_TICKER; i++) {
                suggestions.push(titles[shortcuts[offset + i]]);
            }
            return { suggestions, exactTicker: titles[shortcuts[offset + MAX_SUGGESTIONS]] };
        }

        const decomposed = /[가-힣]/.test(lower) ? disassembleHangul(lower) : lower;
        const shared = lower === decomposed;
        const decomposedPtr = shared ? queryPtr : queryPtr + lower.length * 2;
        reserve(decomposedPtr + decomposed.length * 2);
        const chars = new Uint16Array(memory.buffer, queryPtr, lower.length + (shared ? 0 : decomposed.length));
        for (let i = 0; i < lower.length; i++) chars[i] = lower.charCodeAt(i);
        if (!shared) {
            for (let i = 0; i < decomposed.length; i++) chars[lower.length + i] = decomposed.charCodeAt(i);
        }

        const ranks = new Uint8Array(memory.buffer, output, titles.length);
        ranks.fill(127);
        const lowerMask = queryMask(lower);
        scanMasked(records, count, queryPtr, lower.length, decomposedPtr, decomposed.length,
            Number(/^[ㄱ-ㅎ]+$/.test(lower)), output, signatures, lowerMask, shared ? lowerMask : queryMask(decomposed));

        const buckets: string[][] = [[], [], [], [], []];
        let exactTicker: string | undefined;
        let exactMatches = 0;
        for (let i = 0; i < ranks.length; i++) {
            const rank = ranks[i];
            if (rank & 128) {
                exactMatches++;
                exactTicker = titles[i];
            }
            const bucket = buckets[rank & 127];
            if (bucket && bucket.length < MAX_SUGGESTIONS) bucket.push(titles[i]);
        }
        return {
            suggestions: buckets.flat().slice(0, MAX_SUGGESTIONS),
            exactTicker: exactMatches === 1 ? exactTicker : undefined,
        };
    };
}

export function decodeSimdStockSearch(exports: SimdExports, buffer: ArrayBuffer): SimdStockSearch {
    if (buffer.byteLength < INDEX_HEADER_BYTES) throw new Error('Invalid stock search index');
    const header = new DataView(buffer);
    const records = header.getUint32(4, true);
    const count = header.getUint32(8, true);
    const titleCount = header.getUint32(12, true);
    const packedBytes = records + count * 12;
    const shortcutsStart = INDEX_HEADER_BYTES + packedBytes;
    const titlesStart = shortcutsStart + SHORT_TABLE_SIZE * 2;
    if (header.getUint32(0, true) !== INDEX_MAGIC || records % 4 !== 0 || titlesStart >= buffer.byteLength) {
        throw new Error('Invalid stock search index');
    }
    const titles: unknown = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, titlesStart)));
    if (!Array.isArray(titles) || titles.length !== titleCount || titleCount > NO_TICKER
        || titles.some(title => typeof title !== 'string')) {
        throw new Error('Invalid stock search titles');
    }
    const packed = new Uint8Array(buffer, INDEX_HEADER_BYTES, packedBytes);
    const shortcuts = new Uint16Array(buffer, shortcutsStart, SHORT_TABLE_SIZE).slice();
    return createSimdStockSearch(exports, packed, records, count, titles, shortcuts);
}
