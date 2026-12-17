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
    collect(from: number, size: number, result: number): void;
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
    { memory, scanMasked, collect }: SimdExports,
    packed: Uint8Array,
    records: number,
    count: number,
    titles: readonly string[],
    shortcuts?: Uint16Array,
): SimdStockSearch {
    const signatures = records + count * 8;
    const output = packed.byteLength;
    // Keep padding for the last 16-byte result load and align the result buckets.
    const resultPtr = (output + titles.length + 19) & ~3;
    const queryPtr = resultPtr + 228;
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

        collect(output, titles.length, resultPtr);
        const results = new Uint32Array(memory.buffer, resultPtr, 57);
        const suggestions: string[] = [];
        for (let i = 0; i < 55 && suggestions.length < MAX_SUGGESTIONS; i += 11) {
            for (let j = 1; j <= results[i] && suggestions.length < MAX_SUGGESTIONS; j++) {
                suggestions.push(titles[results[i + j]]);
            }
        }
        return { suggestions, exactTicker: results[55] === 1 ? titles[results[56]] : undefined };
    };
}

export function decodeSimdStockSearch(exports: SimdExports, buffer: ArrayBuffer, koreanShortcuts?: Uint16Array): SimdStockSearch {
    if (buffer.byteLength < INDEX_HEADER_BYTES || typeof exports.collect !== 'function') {
        throw new Error('Invalid stock search index');
    }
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
    const search = createSimdStockSearch(exports, packed, records, count, titles, shortcuts);
    return koreanShortcuts ? decodeKoreanShortcuts(search, titles, koreanShortcuts) : search;
}

export function koreanShortQueryId(query: string) {
    const first = query.charCodeAt(0);
    const second = query.charCodeAt(1);
    const isInitial = first >= 0x3131 && first <= 0x314e;
    if (query.length === 1) {
        if (first >= 0xac00 && first <= 0xd7a3) return first - 0xac00;
        if (isInitial) return 11172 + first - 0x3131;
    }
    if (query.length === 2 && isInitial && second >= 0x3131 && second <= 0x314e) {
        return 11202 + (first - 0x3131) * 30 + second - 0x3131;
    }
    return -1;
}

export const KOREAN_SHORT_ROW_SIZE = SHORT_ROW_SIZE + 1;

function lowerBound(length: number, lessThan: (position: number) => boolean) {
    let start = 0;
    let end = length;
    while (start < end) {
        const middle = (start + end) >>> 1;
        if (lessThan(middle)) start = middle + 1;
        else end = middle;
    }
    return start;
}

function decodeKoreanShortcuts(base: SimdStockSearch, titles: readonly string[], rows: Uint16Array): SimdStockSearch {
    return query => {
        const id = koreanShortQueryId(query.trim().toLowerCase());
        if (id < 0) return base(query);
        const start = lowerBound(rows.length / KOREAN_SHORT_ROW_SIZE,
            position => rows[position * KOREAN_SHORT_ROW_SIZE] < id) * KOREAN_SHORT_ROW_SIZE;
        if (rows[start] !== id) return { suggestions: [], exactTicker: undefined };
        const suggestions: string[] = [];
        for (let i = 1; i <= MAX_SUGGESTIONS && rows[start + i] !== NO_TICKER; i++) {
            suggestions.push(titles[rows[start + i]]);
        }
        return { suggestions, exactTicker: titles[rows[start + SHORT_ROW_SIZE]] };
    };
}

export type BalanceSimdStockSearch = SimdStockSearch & {
    order: Uint16Array;
};

export function decodeBalanceSimdStockSearch(exports: SimdExports, buffer: ArrayBuffer): BalanceSimdStockSearch {
    const header = new DataView(buffer);
    const indexBytes = header.getUint32(0, true);
    const optionCount = header.getUint32(4, true);
    const tablesStart = 8 + indexBytes + indexBytes % 2;
    const shortcutsStart = tablesStart + optionCount * 2;
    const shortcutBytes = buffer.byteLength - shortcutsStart;
    if (indexBytes < INDEX_HEADER_BYTES || optionCount > NO_TICKER || shortcutBytes < 0
        || shortcutBytes % (2 * KOREAN_SHORT_ROW_SIZE) !== 0) {
        throw new Error('Invalid balance stock search index');
    }
    const order = new Uint16Array(buffer, tablesStart, optionCount).slice();
    if (order.some(position => position >= optionCount)) throw new Error('Invalid balance stock option order');
    const shortcuts = new Uint16Array(buffer, shortcutsStart).slice();
    return Object.assign(decodeSimdStockSearch(exports, buffer.slice(8, 8 + indexBytes), shortcuts.length ? shortcuts : undefined),
        { order });
}

export function isBalanceStockOption(options: readonly string[], order: Uint16Array, value: string) {
    const lower = value.toLowerCase();
    const position = lowerBound(order.length, index => options[order[index]].toLowerCase() < lower);
    return options[order[position]]?.toLowerCase() === lower;
}
