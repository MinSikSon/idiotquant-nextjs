
import Phaser from "phaser";
import { BTN, C, FS, S, TITLE_H, fontOf, mkText, type Band, type BtnSkin } from "./theme";

export { TITLE_H };
const B = 2;
const STEP = 2;

/**
 * 3D 베벨 상자 하나.
 *
 * @param sunken 들어간 것으로 그린다(홈·눌린 버튼·못 누르는 버튼). 모서리가 뒤집힌다.
 */
export function bevel(
    scene: Phaser.Scene, x: number, y: number, w: number, h: number,
    opts: { face?: number; sunken?: boolean } = {},
): Phaser.GameObjects.Graphics {
    const g = scene.add.graphics();
    const face = opts.face ?? C.panel;
    const tl = opts.sunken ? C.line : C.lit;
    const br = opts.sunken ? C.lit : C.line;

    g.fillStyle(face, 1).fillRect(x, y, w, h);
    g.fillStyle(tl, 1).fillRect(x, y, w, B).fillRect(x, y, B, h);
    g.fillStyle(br, 1).fillRect(x, y + h - B, w, B).fillRect(x + w - B, y, B, h);
    return g;
}

export function crt(
    scene: Phaser.Scene, x: number, y: number, w: number, h: number,
): Phaser.GameObjects.Graphics {
    const g = scene.add.graphics();
    g.fillStyle(C.screen, 1).fillRect(x, y, w, h);
    g.fillStyle(C.line, 1).fillRect(x, y, w, 1).fillRect(x, y, 1, h);
    g.fillStyle(C.lit, 1).fillRect(x, y + h - 1, w, 1).fillRect(x + w - 1, y, 1, h);
    return g;
}

export interface WinFrame {
    parts: Phaser.GameObjects.GameObject[];
    body: Band;
    bar: Band;
}

/**
 * 창 하나 — 베벨 + 남색 제목 표시줄.
 *
 * **제목 표시줄에 `_ □ ×` 를 그리지 않는다.** 그 시절 화면에는 있었지만 눌러도 아무
 * 일이 없는 버튼을 셋이나 세우는 셈이다. 이 게임에서 창은 사람이 연 것이 아니라 화면이
 * 세운 것이라, 닫을 수도 최소화할 수도 없다.
 *
 * @param note 제목 표시줄 오른쪽에 붙는 한마디. 그 시절 프로그램이 파일 이름이나 접속
 *   상태를 여기 적었다. 이 게임에서는 계좌와 근거가 든다 — 늘 보여야 하지만 **판을
 *   하나 더 세울 값어치는 없는** 것들이다.
 */
export function winFrame(
    scene: Phaser.Scene, x: number, y: number, w: number, h: number,
    title: string, note?: { text: string; color?: string },
): WinFrame {
    const parts: Phaser.GameObjects.GameObject[] = [];
    parts.push(bevel(scene, x, y, w, h));

    const barX = x + B + 1;
    const barY = y + B + 1;
    const barW = w - B * 2 - 2;
    const g = scene.add.graphics();
    g.fillStyle(C.bar, 1).fillRect(barX, barY, barW, TITLE_H);
    const lit = Math.round(barW * 0.62);
    for (let dx = 0; dx < lit; dx += STEP) {
        g.fillStyle(C.barLit, 0.55 * (1 - dx / lit)).fillRect(barX + dx, barY, STEP, TITLE_H);
    }
    parts.push(g);

    const f = fontOf(scene);
    const cy = barY + TITLE_H / 2;
    const titleT = mkText(scene, barX + 6, cy, title, {
        fontFamily: f, fontSize: `${FS.xs}px`, color: S.barInk,
    }).setOrigin(0, 0.5);
    parts.push(titleT);

    if (note) {
        const room = barW - 12 - titleT.displayWidth - 8;
        const t = mkText(scene, barX + barW - 6, cy, note.text, {
            fontFamily: f, fontSize: `${FS.xs}px`, color: note.color ?? S.barInk,
        }).setOrigin(1, 0.5);
        if (t.displayWidth > room) t.destroy(); else parts.push(t);
    }

    const top = barY + TITLE_H + 2;
    return {
        parts,
        body: { x: x + B + 2, y: top, w: w - B * 2 - 4, h: Math.max(0, y + h - B - 2 - top) },
        bar: { x: barX, y: barY, w: barW, h: TITLE_H },
    };
}

export function btnFace(
    scene: Phaser.Scene, x: number, y: number, w: number, h: number, skin: BtnSkin,
): Phaser.GameObjects.Graphics[] {
    const out: Phaser.GameObjects.Graphics[] = [];
    if (skin.ring) {
        const ring = scene.add.graphics();
        ring.lineStyle(1, C.edge, 1).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        out.push(ring);
        out.push(bevel(scene, x + 2, y + 2, w - 4, h - 4, { face: skin.face }));
    } else {
        out.push(bevel(scene, x, y, w, h, { face: skin.face, sunken: skin.sunken }));
    }
    return out;
}

export function skinOf(on: boolean, primary: boolean): BtnSkin {
    return !on ? BTN.off : primary ? BTN.primary : BTN.normal;
}


export const DIE = 19;

const PIP = 3;
const PIP_EDGE = 3;

const PIPS: Record<number, ReadonlyArray<readonly [number, number]>> = {
    1: [[1, 1]],
    2: [[0, 0], [2, 2]],
    3: [[0, 0], [1, 1], [2, 2]],
    4: [[0, 0], [2, 0], [0, 2], [2, 2]],
    5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
    6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};

/**
 * 주사위 한 알. **흰 면에 검은 눈** — 그 시절 화면에서도 주사위는 주사위였다.
 *
 * @param value 1~6. 범위를 벗어나면 빈 면을 그린다(고장을 숨기지 않는다).
 */
export function die(
    scene: Phaser.Scene, x: number, y: number, value: number, size = DIE,
): Phaser.GameObjects.Graphics {
    const g = scene.add.graphics();
    g.fillStyle(0xf2f4f6, 1).fillRect(x, y, size, size);
    g.fillStyle(C.lit, 1).fillRect(x, y, size, B).fillRect(x, y, B, size);
    g.fillStyle(C.line, 1).fillRect(x, y + size - B, size, B).fillRect(x + size - B, y, B, size);

    const edge = Math.max(2, Math.round((size * PIP_EDGE) / DIE));
    const pip = Math.max(2, Math.round((size * PIP) / DIE));
    const step = (size - edge * 2 - pip) / 2;
    g.fillStyle(0x1b1f22, 1);
    for (const [cx, cy] of PIPS[value] ?? []) {
        g.fillRect(Math.round(x + edge + cx * step), Math.round(y + edge + cy * step), pip, pip);
    }
    return g;
}
