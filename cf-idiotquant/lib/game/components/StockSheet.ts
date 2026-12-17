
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

const CHART_MIN = 60;
const BTN_H = 44;
const VERDICT_H = 40;
const ACT_H = 26;
const HEAD_H = 22;

export interface StockSheetDeps {
    scene: Phaser.Scene;
    band: Band;
    row(): StockRow | null;
    read(): MarketRead | null;
    recall(): Regime | null;
    researchBlock(): ResearchBlock;
    otherThesis(): string | null;
    researchCost(): number;
    block(): OrderBlock;
    sellBlock(): SellBlock;
    clientName(): string;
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

        const read = this.d.read();
        const hasVerdict = read?.regime != null;
        const memo = hasVerdict ? null : recallSay(this.d.recall());

        const btnY = band.y + band.h - BTN_H - 4;
        const actY = btnY - ACT_H - 6;
        const verdictY = actY - VERDICT_H - 6;
        const headY = band.y + 3;
        const chartY = headY + HEAD_H + 4;
        const hasPanel = hasVerdict || memo !== null;
        const chartH = (hasPanel ? verdictY : actY) - 6 - chartY;
        const hasChart = chartH >= CHART_MIN;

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

        const v = verdictOf(read);
        if (hasVerdict || memo) {
            const say = hasVerdict ? verdictSay(v) : memo!;
            const tone = hasVerdict
                ? (v === "buy" ? S.up : v === "avoid" ? S.down : S.gold)
                : S.steel;

            root.add(crt(scene, x0, verdictY, inW, VERDICT_H));
            root.add(mkText(scene, x0 + 8, verdictY + 5, say.head, {
                fontFamily: f, fontSize: `${FS.sm}px`, color: tone,
            }));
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
            if (subT.displayWidth > inW - 16) {
                let cut = say.sub;
                while (cut.length > 1 && subT.displayWidth > inW - 16) {
                    cut = cut.slice(0, -1);
                    subT.setText(`${cut}…`);
                }
            }
            root.add(subT);
        }

        const rb = this.d.researchBlock();
        const other = this.d.otherThesis();
        const cost = this.d.researchCost();
        const mine = rb === "thisStock";
        const can = rb === "none";
        const label = researchSay(rb, { other, cost });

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

        const half = (inW - 6) / 2;
        const who = this.d.clientName();
        const block = this.d.block();

        if (block !== "none") {
            const say = blockSay(block);
            this.cell(root, x0, btnY, half, BTN_H, say.label, say.sub, null, false);
        } else {
            this.cell(root, x0, btnY, half, BTN_H,
                mine ? st("sheet.pitchThesis") : st("sheet.pitchBlind"),
                mine ? st("sheet.toWho", { who, say: this.d.incomingSay() }) : st("sheet.blindRisk"),
                () => this.d.onBuy(row.stock.id), mine && worthRecommending(v));
        }

        const sb = this.d.sellBlock();
        const sell = sellSay(sb);
        this.cell(root, x0 + half + 6, btnY, half, BTN_H, sell.label,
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

export const SHEET_MIN = HEAD_H + 4 + VERDICT_H + 6 + ACT_H + 6 + BTN_H + 7;
