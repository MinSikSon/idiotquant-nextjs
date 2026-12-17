import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import wabt from 'wabt';
import { buildStockDirectory } from '../lib/utils/stockSearchDirectory.ts';
import { buildStockSearchIndex } from '../lib/utils/stockSuggestions.ts';
import {
    createSimdStockSearch, INDEX_HEADER_BYTES, INDEX_MAGIC, MAX_SUGGESTIONS,
    NO_TICKER, queryMask, SHORT_ALPHABET, SHORT_TABLE_SIZE, shortQueryOffset,
} from '../lib/utils/stockSearchSimd/index.ts';

const data = new URL('../public/data/', import.meta.url);
const outputFile = name => process.argv[2] ? resolve(process.argv[2], name) : new URL(name, data);
const json = async name => JSON.parse(await readFile(new URL(name, data), 'utf8'));
const [usLists, codes, names, byName] = await Promise.all([
    Promise.all(['nasdaq', 'nyse', 'amex'].map(exchange => json(`usStockSymbols/${exchange}_full_tickers.json`))),
    json('validCorpCodeArray.json'),
    json('validCorpNameArray.json'),
    json('validCorpCode.json'),
]);
const directory = buildStockDirectory(usLists.flat(), codes, names, byName);
const entries = buildStockSearchIndex(directory.allTickers, [...directory.krStocks, ...directory.usStocks]);
entries.sort((a, b) => a.text.length - b.text.length);
if (entries.length > NO_TICKER) throw new RangeError('Stock search index has too many tickers');

const strings = new Map();
const rows = [];
let byteLength = 0;
function add(text, id, variant) {
    if (text.length >= 4096) throw new RangeError('Stock search term is too long');
    let string = strings.get(text);
    if (!string) {
        const ascii = /^[\x00-\x7f]*$/.test(text);
        if (!ascii) byteLength = (byteLength + 1) & ~1;
        string = { ascii, offset: byteLength, mask: queryMask(text) };
        strings.set(text, string);
        byteLength += text.length * (ascii ? 1 : 2);
    }
    const descriptor = text.length | (id << 12) | (variant << 28) | (string.ascii ? 0x80000000 : 0);
    rows.push({ offset: string.offset, descriptor, mask: string.mask });
}
for (const [id, entry] of entries.entries()) {
    for (const [termIndex, term] of [entry, ...entry.aliases].entries()) {
        const shared = term.lower === term.disassembled;
        add(term.lower, id, Number(termIndex !== 0) | (shared ? 4 : 0));
        if (!shared) add(term.disassembled, id, 2);
        if (term.lower !== term.chosung) add(term.chosung, id, 3);
    }
}

const records = (byteLength + 3) & ~3;
const masks = records + rows.length * 8;
const packed = Buffer.alloc(masks + rows.length * 4);
for (const [text, { ascii, offset }] of strings) packed.write(text, offset, ascii ? 'ascii' : 'utf16le');
for (const [i, row] of rows.entries()) {
    packed.writeUInt32LE(row.offset, records + i * 8);
    packed.writeInt32LE(row.descriptor, records + i * 8 + 4);
    packed.writeInt32LE(row.mask, masks + i * 4);
}

const wat = await readFile(new URL('../lib/utils/stockSearchSimd/scan.wat', import.meta.url), 'utf8');
const compiler = await wabt();
const parsed = compiler.parseWat('scan.wat', wat, { simd: true });
parsed.validate({ simd: true });
const wasm = parsed.toBinary({}).buffer;
parsed.destroy();
const { instance } = await WebAssembly.instantiate(wasm);
const titles = entries.map(entry => entry.text);
const search = createSimdStockSearch(instance.exports, packed, records, rows.length, titles);
const ids = new Map(titles.map((ticker, id) => [ticker, id]));
const shortcuts = Buffer.alloc(SHORT_TABLE_SIZE * 2, 255);
function addShortcut(query) {
    const offset = shortQueryOffset(query);
    const result = search(query);
    for (const [i, ticker] of result.suggestions.entries()) shortcuts.writeUInt16LE(ids.get(ticker), (offset + i) * 2);
    if (result.exactTicker !== undefined) {
        shortcuts.writeUInt16LE(ids.get(result.exactTicker), (offset + MAX_SUGGESTIONS) * 2);
    }
}
for (const first of SHORT_ALPHABET) {
    addShortcut(first);
    for (const second of SHORT_ALPHABET) addShortcut(first + second);
}

const header = Buffer.alloc(INDEX_HEADER_BYTES);
header.writeUInt32LE(INDEX_MAGIC, 0);
header.writeUInt32LE(records, 4);
header.writeUInt32LE(rows.length, 8);
header.writeUInt32LE(titles.length, 12);
await Promise.all([
    writeFile(outputFile('stock-search-v1.wasm'), wasm),
    writeFile(outputFile('stock-search-v1.bin.gz'),
        gzipSync(Buffer.concat([header, packed, shortcuts, Buffer.from(JSON.stringify(titles))]))),
]);
