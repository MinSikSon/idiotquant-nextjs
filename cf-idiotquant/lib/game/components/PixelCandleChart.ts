// 캔들 차트 — 도트 격자 위에 그린다.
//
// Graphics 하나로 다 그리는 이유: 캔들은 사각형 하나와 선 하나가 전부라 차트 라이브러리가
// 할 일이 없고, 캔버스 게임 위에 DOM 차트를 겹치면 구조가 꼬인다.
//
// 매 턴 `render()` 를 다시 부른다. 12봉짜리라 통째로 다시 그려도 싸다.
//
// ── 이 차트에는 **글자가 없다** ────────────────────────────────────
// 고가·저가·현재가·국면을 네 귀퉁이에 적던 때가 있었다. 그런데 그 넷이 전부 다른
// 자리에 이미 있다 — 현재가는 바로 위 머리줄에, 국면은 아래 판정 칸에(`StockSheet`),
// 고가·저가는 **봉의 모양 자체가** 말한다. 같은 값을 두 번 적으면 화면만 시끄럽고,
// 어느 쪽을 봐야 하는지가 오히려 흐려진다.
//
// 이동평균선도 같이 뺐다. **이 게임의 어떤 규칙도 이동평균을 안 읽는다** — 판단은
// 국면과 베타에서 나오고(`core/research.ts` 의 `verdictOf`), 추세는 봉이 이미 말한다.
// 게다가 5일선인데 프롤로그는 봉이 여섯뿐이라 점 두 개짜리 토막으로 떴다.
// **정보처럼 생겼지만 아무것도 안 알려 주는 선**이 제일 나쁘다.
//
// 남은 것은 그림뿐이다: 봉과 지금 값의 가로 점선. 숫자로 읽을 것은 전부 검은 줄이
// 지고, 여기는 **모양으로 읽는다.**

import Phaser from "phaser";
import type { Candle, MarketRead } from "@/lib/game/core/types";
import { C, S, FS, fontOf, mkText } from "@/lib/game/ui/theme";

export const VISIBLE_BARS = 12;

export interface ChartOpts {
    x: number;
    y: number;
    width: number;
    height: number;
}

export class PixelCandleChart extends Phaser.GameObjects.Container {
    private readonly boxW: number;
    private readonly boxH: number;

    private frame: Phaser.GameObjects.Graphics;
    private plot: Phaser.GameObjects.Graphics;
    private ghostLabels: Phaser.GameObjects.Text[] = [];

    constructor(scene: Phaser.Scene, o: ChartOpts) {
        super(scene, o.x, o.y);
        this.boxW = o.width;
        this.boxH = o.height;

        this.frame = scene.add.graphics();
        this.plot = scene.add.graphics();

        const mk = (align: "left" | "right") =>
            mkText(scene, 0, 0, "", { fontFamily: fontOf(scene), fontSize: `${FS.xs}px`, color: S.inkDim })
                .setOrigin(align === "right" ? 1 : 0, 0);

        this.ghostLabels = [0, 1].map(() => mk("left").setColor(S.inkDim).setVisible(false));

        this.add([this.frame, this.plot, ...this.ghostLabels]);
        scene.add.existing(this);

        this.drawFrame();
    }

    private drawFrame() {
        const g = this.frame;
        g.clear();
        g.fillStyle(C.screen, 1).fillRect(0, 0, this.boxW, this.boxH);
        g.lineStyle(1, C.grid, 1).strokeRect(0.5, 0.5, this.boxW - 1, this.boxH - 1);

        g.fillStyle(C.grid, 1);
        for (let gy = 12; gy < this.boxH - 8; gy += 12) {
            for (let gx = 8; gx < this.boxW - 6; gx += 12) {
                g.fillRect(gx, gy, 1, 1);
            }
        }
    }

    /**
     * @param history 봉 전체. 뒤에서 VISIBLE_BARS 개만 그린다.
     * @param read    읽어 낸 것. **예보의 유령 봉에만 쓴다** — 국면은 글자로 안 적는다.
     */
    render(history: readonly Candle[], read?: MarketRead | null): void {
        const g = this.plot;
        g.clear();

        const bars = history.slice(-VISIBLE_BARS);
        if (bars.length === 0) return;

        const padX = 10, padY = 16;
        const left = padX, right = this.boxW - padX;
        const top = padY, bottom = this.boxH - padY;

        const peek = read?.next ?? [];

        const ghosts: number[] = [];
        let ghostFrom = bars[bars.length - 1]!.c;
        for (let k = 0; k < Math.min(2, peek.length); k++) {
            ghostFrom = Math.max(1, Math.round(ghostFrom * (1 + peek[k]! / 100)));
            ghosts.push(ghostFrom);
        }

        let lo = Infinity, hi = -Infinity;
        for (const b of bars) {
            if (b.l < lo) lo = b.l;
            if (b.h > hi) hi = b.h;
        }
        for (const v of ghosts) {
            if (v < lo) lo = v;
            if (v > hi) hi = v;
        }
        const span = hi - lo || 1;
        const py = (v: number) => bottom - ((v - lo) / span) * (bottom - top);

        // 칸은 **항상 12개**로 나눈다. 봉 개수로 나누면 턴이 갈 때마다 폭이 변해
        // 차트 전체가 좌우로 요동친다.
        // 예보가 있으면 그만큼 칸을 더 나눈다. 유령 봉이 화면 밖으로 나가면 안 된다.
        const slots = VISIBLE_BARS + ghosts.length;
        const step = (right - left) / slots;
        const bodyW = Math.max(3, Math.floor(step * 0.58));

        for (let i = 0; i < bars.length; i++) {
            const b = bars[i]!;
            const cx = Math.round(left + step * i + step / 2);
            const up = b.c >= b.o;
            const col = up ? C.up : C.down;

            g.lineStyle(1, col, 1);
            g.beginPath();
            g.moveTo(cx + 0.5, Math.round(py(b.h)) + 0.5);
            g.lineTo(cx + 0.5, Math.round(py(b.l)) + 0.5);
            g.strokePath();

            const yo = py(b.o), yc = py(b.c);
            const bh = Math.max(2, Math.abs(yc - yo));
            g.fillStyle(col, 1);
            g.fillRect(cx - Math.floor(bodyW / 2), Math.round(Math.min(yo, yc)), bodyW, Math.round(bh));
        }

        for (const gl of this.ghostLabels) gl.setVisible(false);
        if (ghosts.length > 0) {
            let ghostFrom = bars[bars.length - 1]!.c;
            for (let k = 0; k < ghosts.length; k++) {
                const pct = peek[k]!;
                const to = ghosts[k]!;
                const cx = Math.round(left + step * (bars.length + k) + step / 2);
                const col = pct >= 0 ? C.up : C.down;

                const yFrom = py(ghostFrom), yTo = py(to);
                const bh = Math.max(2, Math.abs(yTo - yFrom));
                g.lineStyle(1, col, 0.85);
                g.strokeRect(
                    cx - Math.floor(bodyW / 2) + 0.5, Math.round(Math.min(yFrom, yTo)) + 0.5,
                    bodyW - 1, Math.round(bh),
                );
                const gl = this.ghostLabels[k];
                if (gl) {
                    const ly2 = Math.max(top + 1,
                        Math.min(bottom - FS.xs - 1, Math.min(yFrom, yTo) - FS.xs - 2));
                    gl.setVisible(true)
                        .setPosition(cx - Math.floor(bodyW / 2), ly2)
                        .setText(`+${k + 1}`)
                        .setColor(pct >= 0 ? S.up : S.down);
                }
                ghostFrom = to;
            }
        }

        const last = bars[bars.length - 1]!;
        const ly = Math.round(py(last.c)) + 0.5;
        g.fillStyle(C.inkDim, 0.7);
        for (let dx = left; dx < right; dx += 6) g.fillRect(dx, ly, 3, 1);
    }
}
