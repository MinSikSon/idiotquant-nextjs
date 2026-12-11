// 고른 종목 — **회사 화면의 본체.** 차트 · 알아본 것 · 체결.
//
// ── 이 판이 하는 일 ────────────────────────────────────────────
// 목록이 별도 화면으로 나가면서(`StockList`) 회사 화면에는 **고른 종목 하나**만 남았다.
// 그래서 이 판이 세로를 넉넉히 쓴다 — 예전에는 목록과 자리를 나눠 쓰느라 차트가
// 64px 로 눌리고 알아본 결과가 구석의 한 줄이었다.
//
// ── 알아본 것이 여기서 말을 한다 ───────────────────────────────
// 「알아본다에 효과가 없다」는 말을 들은 자리가 이곳이다. 값은 제대로 계산되고 있었는데
// **차트 오른쪽 위 12px 짜리 금색 한 줄**이 3 에너지의 보상 전부였다. 지금은 판정이
// 검은 화면 한 칸을 차지하고(`verdictSay`), 그 판정이 **어느 버튼을 밝힐지까지 정한다.**
//
// 판정을 내리는 것은 `core/research.ts` 다. 화면이 「하락이면 사지 마라」를 다시 적으면
// 규칙이 두 군데가 되고, 어느 날 한쪽만 바뀐다.

import Phaser from "phaser";
import type { MarketRead, Regime } from "@/lib/game/core/types";
import { verdictOf, verdictSay, worthRecommending } from "@/lib/game/core/research";
import { recallSay } from "@/lib/game/core/chronicle";
import {
    blockSay, researchSay, sellSay,
    type OrderBlock, type ResearchBlock, type SellBlock,
} from "@/lib/game/core/orders";
import { PixelCandleChart } from "@/lib/game/components/PixelCandleChart";
import type { StockRow } from "@/lib/game/components/StockList";
import { C, FS, PAD, S, type Band, fontOf, mkText, price, pressable } from "@/lib/game/ui/theme";
import { st } from "@/lib/game/i18n";
import { btnFace, crt, skinOf } from "@/lib/game/ui/win95";

/** 이보다 얇으면 봉의 몸통과 꼬리가 안 갈린다 — 그때는 차트를 안 그린다. */
const CHART_MIN = 60;
/** 체결 버튼 한 칸의 높이. */
const BTN_H = 44;
/** 판정 칸 — 머리 한 줄과 부제 한 줄. */
const VERDICT_H = 40;
/** 「알아본다」 줄. */
const ACT_H = 26;
/** 머리 — 이름·베타와 시세. */
const HEAD_H = 22;

export interface StockSheetDeps {
    scene: Phaser.Scene;
    band: Band;
    /** 지금 고른 종목의 줄. 없으면 아무것도 안 그린다. */
    row(): StockRow | null;
    /**
     * 이 종목에 대해 **읽어 낸 것.** 안 알아봤으면 null.
     *
     * **다른 종목을 알아본 것을 여기 넘기지 말 것** — 국면은 시장 하나짜리라
     * 그러면 3 에너지로 아홉 종목이 다 열린다.
     */
    read(): MarketRead | null;
    /**
     * 이번 턴을 **겪은 적이 있는가**(`core/chronicle.ts`). 없으면 null.
     *
     * `read()` 와 헷갈리지 말 것 — 저건 3 에너지를 주고 산 **근거**고, 이건 지난 회차에
     * 살아 본 **기억**이다. 기억은 「알아볼 값어치가 있는 턴인가」만 말하고 근거가
     * 되지는 않는다. 둘이 한 칸을 나눠 쓰되 **말과 색이 다르다.**
     */
    recall(): Regime | null;
    /** 지금 알아보는 것을 막는 것. `"thisStock"` 이면 이미 알아본 것이다(`core/orders.ts`). */
    researchBlock(): ResearchBlock;
    /** 이번 턴에 이미 다른 종목을 알아봤으면 그 이름. */
    otherThesis(): string | null;
    researchCost(): number;
    /** 지금 권하는 것을 막는 것. `"none"` 이면 누를 수 있다(`core/orders.ts`). */
    block(): OrderBlock;
    /**
     * 지금 파는 것을 막는 것. `"none"` 이면 누를 수 있다(`core/orders.ts`).
     *
     * **주수만 보고 판단하지 말 것** — 한 턴에 체결은 한 번이라 오늘 이미 거뒀거나
     * 권해서 샀으면 파는 칸도 잠긴다. 그 규칙은 `sellBlock` 이 안다.
     */
    sellBlock(): SellBlock;
    /** 지금 앞에 앉은 사람의 이름. */
    clientName(): string;
    /**
     * 지금 권하면 그 사람이 **맡길 돈.** 이미 서식이 갖춰진 문자열로 온다.
     *
     * 예전에는 이 자리에 「현금 절반」이라고 적혀 있었다. 계좌가 언제나 돈을 들고
     * 열리던 때의 말이다 — 1998 은 **0 원으로 열리므로** 그 줄이 「없는 돈의 절반」을
     * 가리키게 됐다. 실제로 쓰이는 돈은 이 사람이 지금 내놓는 것이다.
     */
    incomingSay(): string;
    onResearch(id: string): void;
    onBuy(id: string): void;
    onSell(id: string): void;
}

export class StockSheet {
    private readonly d: StockSheetDeps;
    private root: Phaser.GameObjects.Container | null = null;

    constructor(deps: StockSheetDeps) { this.d = deps; }

    close(): void {
        this.root?.destroy(true);
        this.root = null;
    }

    draw(): void {
        const { scene, band } = this.d;
        const row = this.d.row();
        if (!row || band.h <= 0) return;

        const root = scene.add.container(0, 0);
        this.root = root;

        const f = fontOf(scene);
        const up = row.changePct >= 0;
        const x0 = band.x + 3;
        const inW = band.w - 6;

        /* ── 자리 잡기 ─────────────────────────────────────────────
           아래에서부터 잡는다. 버튼과 「알아본다」는 반드시 서고, 차트가 남는 것을 쓴다.

           **판정 칸은 알아봤을 때만 선다.** 안 알아본 턴에는 「아직 안 알아봤다 /
           알아봐야 국면이 열린다」가 떴는데, 바로 아래 줄이 「이 종목을 알아본다」라
           **같은 말을 두 번** 하는 셈이었다. 지금은 그 칸이 아예 없고, 차트가 그만큼
           커진다 — 그리고 판정 칸이 뜨는 것 자체가 3 에너지를 쓴 표시가 된다. */
        const read = this.d.read();
        const hasVerdict = read?.regime != null;
        // 겪어서 아는 것. 알아본 것이 있으면 그쪽이 이기므로 그때는 안 본다.
        const memo = hasVerdict ? null : recallSay(this.d.recall());

        const btnY = band.y + band.h - BTN_H - 4;
        const actY = btnY - ACT_H - 6;
        const verdictY = actY - VERDICT_H - 6;
        const headY = band.y + 3;
        const chartY = headY + HEAD_H + 4;
        const hasPanel = hasVerdict || memo !== null;
        const chartH = (hasPanel ? verdictY : actY) - 6 - chartY;
        const hasChart = chartH >= CHART_MIN;

        /* ── 머리 — 이름과 시세. 값이라 검은 화면 안이다.
           **베타는 여기 없다.** 종목을 *고를 때* 쓰는 값이라 목록에 있고(`StockList`),
           이미 고른 뒤에는 판정의 「턴당 −6.7%」가 그 베타를 먹인 값을 준다. ── */
        const headH = hasChart ? HEAD_H : Math.max(HEAD_H, (hasPanel ? verdictY : actY) - 6 - headY);
        root.add(crt(scene, x0, headY, inW, headH));
        const mid = headY + Math.min(headH, HEAD_H) / 2;
        root.add(mkText(scene, x0 + 6, mid, row.stock.name, {
            fontFamily: f, fontSize: `${FS.sm}px`, color: S.gold,
        }).setOrigin(0, 0.5));
        root.add(mkText(scene, x0 + inW - 6, mid,
            `${price(row.price)}  ${up ? "+" : ""}${row.changePct.toFixed(1)}%`, {
            fontFamily: f, fontSize: `${FS.sm}px`, color: up ? S.up : S.down,
        }).setOrigin(1, 0.5));

        if (hasChart) {
            const chart = new PixelCandleChart(scene, {
                x: x0, y: chartY, width: inW, height: chartH,
            });
            scene.add.existing(chart);
            chart.render(row.stock.history, this.d.read());
            root.add(chart);
        }

        /* ── 판정 — **3 에너지가 사 온 것.** 알아봤거나, 겪어서 알거나. ──
           알아본 것이 있으면 그것이 먼저다. 근거가 기억을 이긴다 — 근거는 이번 판의
           것이고 기억은 지난 판의 것이라, 둘이 다르면 지금 눈으로 본 쪽이 맞다. */
        const v = verdictOf(read);
        if (hasVerdict || memo) {
            const say = hasVerdict ? verdictSay(v) : memo!;
            // **기억은 금색이 아니라 흐린 강철색이다.** 판정과 같은 색을 쓰면
            // 「알아봤다」와 「겪어서 안다」가 화면에서 구별이 안 된다.
            const tone = hasVerdict
                ? (v === "buy" ? S.up : v === "avoid" ? S.down : S.gold)
                : S.steel;

            root.add(crt(scene, x0, verdictY, inW, VERDICT_H));
            root.add(mkText(scene, x0 + 8, verdictY + 5, say.head, {
                fontFamily: f, fontSize: `${FS.sm}px`, color: tone,
            }));
            // 숫자는 오른쪽에. 「턴당 −6.7%」 가 판정의 근거다.
            if (read?.regimeDrift != null) {
                const d = read.regimeDrift;
                root.add(mkText(scene, x0 + inW - 8, verdictY + 5,
                    st("sheet.perTurn", { sign: d >= 0 ? "+" : "", pct: d.toFixed(1) }), {
                    fontFamily: f, fontSize: `${FS.sm}px`, color: tone,
                }).setOrigin(1, 0));
            }
            const subT = mkText(scene, x0 + 8, verdictY + 23, say.sub, {
                fontFamily: f, fontSize: `${FS.xs}px`, color: S.inkDim,
            });
            // 부제가 칸을 넘으면 잘라 낸다 — 줄이면 머리와 크기가 어긋난다.
            if (subT.displayWidth > inW - 16) {
                let cut = say.sub;
                while (cut.length > 1 && subT.displayWidth > inW - 16) {
                    cut = cut.slice(0, -1);
                    subT.setText(`${cut}…`);
                }
            }
            root.add(subT);
        }

        /* ── 알아본다 ──────────────────────────────────────────────
           **근거는 권하기 전에 만들어야 붙는다.** 권한 뒤에 알아보면 에너지만 나가고
           이번 턴에는 아무 값도 안 하는데, 이 줄은 그때도 멀쩡히 열려 있었다. */
        const rb = this.d.researchBlock();
        const other = this.d.otherThesis();
        const cost = this.d.researchCost();
        const mine = rb === "thisStock";
        const can = rb === "none";
        const label = researchSay(rb, { other, cost });

        // **아직 안 알아봤으면 이 줄이 이번 턴의 다음 걸음이다.**
        const actSkin = skinOf(can, true);
        const actParts = btnFace(scene, x0, actY, inW, ACT_H, actSkin);
        for (const g of actParts) root.add(g);
        const actT = mkText(scene, x0 + 8, actY + ACT_H / 2, label, {
            fontFamily: f, fontSize: `${FS.xs}px`, color: actSkin.ink,
        }).setOrigin(0, 0.5);
        root.add(actT);
        if (can) {
            const { zone, shade } = pressable(scene, x0, actY, inW, ACT_H, [...actParts, actT],
                () => this.d.onResearch(row.stock.id));
            root.add(shade); root.add(zone);
        }

        /* ── 체결 ─────────────────────────────────────────────────
           **이 칸 둘은 사고파는 자리다.** 「무른다」는 여기 안 온다 — 아래 버튼 띠에
           있다(`TradingScene.drawActions`). 무름은 한 턴을 통째로 되돌리는 **턴 단위
           행동**이라 종목 하나의 물건이 아니다.

           **한 턴에 체결은 한 번이다.** 그래서 둘 중 하나를 하면 나머지 하나가 잠긴다 —
           권했으면 「오늘은 권했다」, 거뒀으면 「오늘은 거뒀다」. 두 칸의 잠김을 각각
           `recommendBlock` · `sellBlock` 이 정하고(`core/orders.ts`), 여기는 받은 값을
           적을 뿐이다. 화면이 「오늘 체결했으면」을 다시 세면 규칙이 두 군데가 된다.

           바꾸려면 **무른다**. 그 사실을 두 칸의 부제가 각각 말해 준다 — 무름 버튼은
           아래 띠에 있어서, 이 칸만 보던 사람은 턴이 끝난 줄 안다. */
        const half = (inW - 6) / 2;
        const who = this.d.clientName();
        const block = this.d.block();

        if (block !== "none") {
            const say = blockSay(block);
            this.cell(root, x0, btnY, half, BTN_H, say.label, say.sub, null, false);
        } else {
            // **판정이 어느 버튼을 밝힐지 정한다.** 「이 종목은 아니다」라고 말해 놓고
            // 「권한다」를 제일 밝게 두면 화면이 스스로와 싸운다 — 실제로 그랬다.
            this.cell(root, x0, btnY, half, BTN_H,
                mine ? st("sheet.pitchThesis") : st("sheet.pitchBlind"),
                mine ? st("sheet.toWho", { who, say: this.d.incomingSay() }) : st("sheet.blindRisk"),
                () => this.d.onBuy(row.stock.id), mine && worthRecommending(v));
        }

        const sb = this.d.sellBlock();
        const sell = sellSay(sb);
        this.cell(root, x0 + half + 6, btnY, half, BTN_H, sell.label,
            // 팔 수 있을 때는 부제가 **무엇을 파는지**를 말한다 — 막혔을 때의 부제는
            // `sellSay` 가 들고 있다. 「가진 것이 없다」에는 부제가 없다: 이름이 이미
            // 그 말을 하고 있다.
            sb === "none"
                ? st("sharesPnl", { shares: row.shares, sign: row.pnlPct >= 0 ? "+" : "", pct: row.pnlPct.toFixed(0) })
                : sell.sub,
            sb === "none" ? () => this.d.onSell(row.stock.id) : null, false);
    }

    private cell(
        parent: Phaser.GameObjects.Container,
        x: number, y: number, w: number, h: number,
        label: string, sub: string, onTap: (() => void) | null, primary: boolean,
    ): void {
        const { scene } = this.d;
        const f = fontOf(scene);
        const skin = skinOf(onTap !== null, primary);
        const faces = btnFace(scene, x, y, w, h, skin);
        for (const g of faces) parent.add(g);

        const labelT = mkText(scene, x + w / 2, y + 8, label, {
            fontFamily: f, fontSize: `${FS.sm}px`, color: skin.ink,
        }).setOrigin(0.5, 0);
        parent.add(labelT);
        const subT = mkText(scene, x + w / 2, y + 27, sub, {
            fontFamily: f, fontSize: `${FS.xs}px`, color: skin.sub,
        }).setOrigin(0.5, 0);
        parent.add(subT);

        if (!onTap) return;
        const { zone, shade } = pressable(scene, x, y, w, h, [...faces, labelT, subT], onTap);
        parent.add(shade); parent.add(zone);
    }
}

/**
 * 이 판이 제 몫을 하려면 최소 이만큼. `bandsOf` 의 바닥값이 이 값을 센다.
 *
 * **차트는 안 센다.** 차트는 남는 것을 쓰고 자리가 모자라면 아예 안 선다(`hasChart`).
 * 차트까지 바닥값에 넣으면 제일 짧은 격자에서 띠 예산이 41px 모자라 — 넷을 쌓을 수가
 * 없어진다. 반드시 서야 하는 것은 머리 · 판정 · 알아본다 · 체결 넷이다.
 */
export const SHEET_MIN = HEAD_H + 4 + VERDICT_H + 6 + ACT_H + 6 + BTN_H + 7;
