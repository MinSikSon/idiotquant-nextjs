
import type { ArtKey } from "@/lib/game/core/interlude";

export const SHEET_W = 1280;
export const SHEET_H = 1120;

export const FRAMES: Partial<Record<ArtKey, readonly [number, number, number, number]>> = {
    "title": [0, 0, 320, 320],
    "home": [320, 0, 320, 320],
    "office": [640, 0, 320, 320],
    "year-1997": [960, 0, 320, 320],
    "year-1998": [0, 320, 320, 320],
    "year-1999": [320, 320, 320, 320],
    "year-2000": [640, 320, 320, 320],
    "park-debtCleared": [960, 320, 320, 320],
    "park-debtRemains": [0, 640, 320, 320],
    "park-burnout": [320, 640, 320, 320],
    "park-ruined": [640, 640, 320, 320],
    "client-kim": [0, 960, 160, 160],
    "client-mother": [160, 960, 160, 160],
    "client-park": [320, 960, 160, 160],
    "client-choi": [480, 960, 160, 160],
};
