
import Phaser from "phaser";
import type { Cut } from "@/lib/game/core/interlude";
import { drawArt } from "@/lib/game/ui/art";
import { C, FS, MIN_FS, PAD, S, fontOf, mkText, setSize } from "@/lib/game/ui/theme";
import { st } from "@/lib/game/i18n";
import { TITLE_H, crt, winFrame } from "@/lib/game/ui/win95";

const ART_SHARE = 0.38;
const ART_MIN = 84;

export function drawInterlude(
    scene: Phaser.Scene, cut: Cut, w: number, h: number, onDismiss: () => void,
): Phaser.GameObjects.GameObject[] {
    const made: Phaser.GameObjects.GameObject[] = [];
    const font = fontOf(scene);
    const put = <T extends Phaser.GameObjects.GameObject>(o: T): T => { made.push(o); return o; };

    const ground = scene.add.graphics();
    ground.fillStyle(C.bg, 1).fillRect(0, 0, w, h);
    put(ground);

    const margin = Math.max(PAD, Math.round(w * 0.05));
    const dw = Math.min(w - margin * 2, 340);
    const dx = Math.round((w - dw) / 2);
    const inW = dw - 12;

    const lineH = FS.sm + 8;
    const bodyH = cut.lines.length * lineH;
    const hintH = FS.xs + 18;
    const chrome = TITLE_H + 6 + 10;

    const side = Math.min(
        Math.round(h * ART_SHARE),
        inW - 8,
        Math.max(0, h - margin * 2 - chrome - bodyH - hintH - 12),
    );
    const withArt = side >= ART_MIN;
    const dh = Math.min(h - margin * 2, chrome + (withArt ? side + 12 : 0) + bodyH + hintH);
    const dy = Math.max(margin, Math.round((h - dh) / 2));

    const win = winFrame(scene, dx, dy, dw, dh, cut.head);
    for (const o of win.parts) put(o);
    const body = win.body;

    let y = body.y + 5;
    if (withArt) {
        const ax = body.x + Math.round((body.w - side) / 2);
        put(crt(scene, ax, y, side, side));
        const art = drawArt(scene, cut.art, ax + 2, y + 2, side - 4, side - 4);
        if (art) {
            for (const o of art) put(o);
        } else {
            const t = mkText(scene, ax + side / 2, y + side / 2 - FS.xs / 2, st("artPlaceholder"), {
                fontFamily: font, fontSize: `${FS.xs}px`, color: S.inkDim,
            }).setOrigin(0.5, 0);
            put(t);
        }
        y += side + 12;
    }

    for (const line of cut.lines) {
        if (y + FS.sm > body.y + body.h - hintH) break;
        const t = mkText(scene, body.x + body.w / 2, y, line, {
            fontFamily: font, fontSize: `${FS.sm}px`, color: S.faceInk,
        }).setOrigin(0.5, 0);
        const room = body.w - 16;
        if (t.displayWidth > room) setSize(scene, t, Math.max(MIN_FS, Math.floor(FS.sm * (room / t.displayWidth))));
        put(t);
        y += lineH;
    }

    put(mkText(scene, body.x + body.w / 2, body.y + body.h - FS.xs - 6, st("tapToContinue"), {
        fontFamily: font, fontSize: `${FS.xs}px`, color: S.faceDim,
    }).setOrigin(0.5, 0));

    const z = scene.add.zone(0, 0, w, h).setOrigin(0, 0).setInteractive();
    z.on("pointerup", onDismiss);
    put(z);

    return made;
}
