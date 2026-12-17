
import Phaser from "phaser";
import type { ArtKey } from "@/lib/game/core/interlude";
import { FRAMES } from "@/lib/game/ui/artFrames";
import { C } from "@/lib/game/ui/theme";

export type { ArtKey };

const SHEET = "game-sheet";
const SHEET_URL = "/game-art/sheet.webp";

export const ART_VEIL = 0.28;
export const ART_VEIL_BACK = 0.84;

export function preloadArt(scene: Phaser.Scene): void {
    scene.load.once(Phaser.Loader.Events.FILE_LOAD_ERROR, () => {
        console.warn(`[game] ${SHEET_URL} 을 못 받았다. 그림 자리는 자리표시로 남는다.`);
    });
    scene.load.image(SHEET, SHEET_URL);
}

export function sliceArt(scene: Phaser.Scene): void {
    if (!scene.textures.exists(SHEET)) return;
    const t = scene.textures.get(SHEET);
    for (const [key, [x, y, w, h]] of Object.entries(FRAMES)) {
        if (!t.has(key)) t.add(key, 0, x, y, w, h);
    }
}

const FALLBACK: Partial<Record<ArtKey, ArtKey>> = {
    title: "home",
    "year-1997": "office",
    "year-1998": "office",
    "year-1999": "office",
    "year-2000": "office",
};

function resolve(scene: Phaser.Scene, key: ArtKey): ArtKey | null {
    if (!scene.textures.exists(SHEET)) return null;
    const t = scene.textures.get(SHEET);
    if (t.has(key)) return key;
    const alt = FALLBACK[key];
    return alt && t.has(alt) ? alt : null;
}

export function hasArt(scene: Phaser.Scene, key: ArtKey): boolean {
    return resolve(scene, key) !== null;
}

export function drawArt(
    scene: Phaser.Scene, key: ArtKey, x: number, y: number, w: number, h: number,
    opts: { veil?: number; cover?: boolean; tint?: number } = {},
): Phaser.GameObjects.GameObject[] | null {
    const use = resolve(scene, key);
    if (!use) return null;

    const [, , fw, fh] = FRAMES[use]!;
    const k = opts.cover ? Math.max(w / fw, h / fh) : Math.min(w / fw, h / fh);
    const img = scene.add.image(x + w / 2, y + h / 2, SHEET, use).setScale(k);

    if (opts.cover) {
        const sw = Math.min(fw, w / k);
        const sh = Math.min(fh, h / k);
        img.setCrop((fw - sw) / 2, (fh - sh) / 2, sw, sh);
    }

    scene.textures.get(SHEET).setFilter(Phaser.Textures.FilterMode.LINEAR);

    const veil = scene.add.graphics();
    veil.fillStyle(opts.tint ?? C.screen, opts.veil ?? ART_VEIL).fillRect(x, y, w, h);

    return [img, veil];
}
