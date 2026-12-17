
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(ROOT, "game-art-src");
const OUT_SHEET = join(ROOT, "public/game-art/sheet.webp");
const OUT_TS = join(ROOT, "lib/game/ui/artFrames.ts");

const SCENE_COLS = 4;
const SCENE = 320;
const FACE = 160;
const WIDTH = SCENE * SCENE_COLS;

const KEYS = [
    "title", "home", "office",
    "year-1997", "year-1998", "year-1999", "year-2000",
    "park-debtCleared", "park-debtRemains", "park-burnout", "park-ruined",
    "client-kim", "client-mother", "client-park", "client-choi",
];

const cellOf = (key) => (key.startsWith("client-") ? FACE : SCENE);

const srcOf = (key) => [".webp", ".png", ".jpg"]
    .map(ext => join(SRC, key + ext))
    .find(existsSync) ?? null;

function checkKeys() {
    const ts = readFileSync(join(ROOT, "lib/game/core/interlude.ts"), "utf8");
    const block = ts.match(/export const ART_KEYS[^=]*=\s*\[([\s\S]*?)\]/);
    if (!block) throw new Error("interlude.ts 에서 ART_KEYS 를 못 찾았다");
    const there = [...block[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
    const missing = there.filter(k => !KEYS.includes(k));
    const extra = KEYS.filter(k => !there.includes(k));
    if (missing.length || extra.length) {
        throw new Error(`ART_KEYS 와 어긋난다 — 여기 없는 것 ${missing} / 저기 없는 것 ${extra}`);
    }
}

async function fit(file, side) {
    return sharp(file)
        .resize(side, side, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer();
}

async function main() {
    checkKeys();

    const have = KEYS.filter(k => srcOf(k) !== null);
    if (have.length === 0) throw new Error(`${SRC} 에 그림이 하나도 없다`);

    const buf = new Map();
    for (const key of have) buf.set(key, await fit(srcOf(key), cellOf(key)));

    const frames = {};
    const put = [];
    const seen = new Map();
    let x = 0, y = 0, rowH = 0;

    const place = (keys, side) => {
        if (x > 0) { y += rowH; x = 0; rowH = 0; }
        for (const key of keys) {
            const b = buf.get(key);
            const sig = createHash("sha1").update(b).digest("hex");
            const same = seen.get(sig);
            if (same) { frames[key] = same; continue; }

            if (x + side > WIDTH) { y += rowH; x = 0; rowH = 0; }
            const rect = [x, y, side, side];
            frames[key] = rect;
            seen.set(sig, rect);
            put.push({ input: b, left: x, top: y });
            x += side;
            rowH = Math.max(rowH, side);
        }
    };

    place(have.filter(k => cellOf(k) === SCENE), SCENE);
    place(have.filter(k => cellOf(k) === FACE), FACE);
    const height = y + rowH;

    mkdirSync(dirname(OUT_SHEET), { recursive: true });
    await sharp({
        create: { width: WIDTH, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
        .composite(put)
        .webp({ quality: 88, effort: 6 })
        .toFile(OUT_SHEET);

    const rows = KEYS
        .filter(k => frames[k])
        .map(k => `    "${k}": [${frames[k].join(", ")}],`)
        .join("\n");
    const missing = KEYS.filter(k => !frames[k]);

    writeFileSync(OUT_TS, `import type { ArtKey } from "@/lib/game/core/interlude";

export const SHEET_W = ${WIDTH};
export const SHEET_H = ${height};

export const FRAMES: Partial<Record<ArtKey, readonly [number, number, number, number]>> = {
${rows}
};
`);

    const bytes = readFileSync(OUT_SHEET).length;
    console.log(`시트 ${WIDTH}x${height}, ${(bytes / 1024).toFixed(0)}KB, 칸 ${Object.keys(frames).length}/${KEYS.length}`);
    if (missing.length) console.log(`아직 없는 그림: ${missing.join(", ")}`);
}

main().catch(e => { console.error(e.message); process.exit(1); });
