// 전환 — **장소가 바뀌었다는 것을 화면이 말하는 자리.**
//
// 여태는 `this.place = "office"; this.redraw()` 한 줄이면 다음 프레임에 이미 다른
// 장소였다. 집에서 나가는 것도 공원에서 눈을 감는 것도 화면상으로는 같은 다시 그리기라,
// 흐름이 있다는 것 자체가 안 보였다.
//
// ── 왜 대화상자인가 ────────────────────────────────────────────
// 화면이 90년대 윈도우가 되면서 이 막도 그 시절의 물건이 됐다: 책상을 덮고 **대화상자
// 하나가 가운데 선다.** 제목 표시줄에 든 것이 이 전환이 말하는 한마디이고(「1998 결산」),
// 그 아래가 내용이다. 아무 데나 누르면 닫힌다 — 그 시절 대화상자와 다른 점은 이것뿐인데,
// 「확인」 버튼 하나를 세우느니 화면 전체를 누르게 두는 편이 폰에서 낫다.
//
// ── 왜 클래스가 아니라 함수인가 ─────────────────────────────────
// 들고 있을 상태가 없다 — 한 번 그리고, 누르면 사라진다. 그래서 **씬의 `redraw()` 가 매번
// 다시 부르는 순수한 그리기 함수**로 둔다. 그러면 화면을 돌렸을 때(=`redraw()`)
// 막도 공짜로 다시 서고, 방금 고친 카메라 배율·띠 예산을 그대로 물려받는다.
//
// ── 아래 장소의 입력을 삼킨다 ───────────────────────────────────
// 마지막에 화면 전체를 덮는 zone 을 놓는다. `redraw()` 끝에서 불리므로 z 순서로 맨 위에
// 서고, 그래서 막이 떠 있는 동안 아래 버튼이 안 눌린다.

import Phaser from "phaser";
import type { Cut } from "@/lib/game/core/interlude";
import { drawArt } from "@/lib/game/ui/art";
import { C, FS, MIN_FS, PAD, S, fontOf, mkText, setSize } from "@/lib/game/ui/theme";
import { st } from "@/lib/game/i18n";
import { TITLE_H, crt, winFrame } from "@/lib/game/ui/win95";

const ART_SHARE = 0.38;
const ART_MIN = 84;

/**
 * 막 한 장을 그린다.
 *
 * @returns 그린 것 전부. 부르는 쪽이 자기 목록에 넣어 다음 `redraw()` 때 같이 지운다.
 */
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
            // 그림이 없을 때 — 자리표시. 시트가 없어도 화면이 안 깨진다.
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
