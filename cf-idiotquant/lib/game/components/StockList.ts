
import Phaser from "phaser";
import type { Stock } from "@/lib/game/core/types";
import { C, FS, PAD, S, type Band, fontOf, mkText, price, pxOf } from "@/lib/game/ui/theme";
import { st } from "@/lib/game/i18n";
import { bevel, crt } from "@/lib/game/ui/win95";

const ROW_H = 56;
const DRAG_SLOP = 8;
const SCROLL_W = 9;

export interface StockRow {
    stock: Stock;
    price: number;
    changePct: number;
    shares: number;
    pnlPct: number;
    isNew: boolean;
}

export interface StockListDeps {
    scene: Phaser.Scene;
    band: Band;
    rows(): StockRow[];
    selectedId(): string;
    researchedId(): string | null;
    onPick(id: string): void;
}

export class StockList {
    private readonly d: StockListDeps;
    private root: Phaser.GameObjects.Container | null = null;

    private top = 0;
    private dragging = false;
    private dragged = 0;
    private lastPtrY = 0;

    constructor(deps: StockListDeps) { this.d = deps; }

    get isOpen(): boolean { return this.root !== null; }

    open(): void { if (!this.root) this.draw(); }

    close(): void {
        this.root?.destroy(true);
        this.root = null;
    }

    private designY(p: Phaser.Input.Pointer): number { return p.y / pxOf(this.d.scene); }

    private get visible(): number {
        return Math.max(1, Math.floor(this.d.band.h / ROW_H));
    }

    private get needsScroll(): boolean {
        return this.d.rows().length > this.visible;
    }

    private get rowW(): number {
        return this.d.band.w - (this.needsScroll ? SCROLL_W : 0);
    }

    private get maxTop(): number {
        return Math.max(0, this.d.rows().length - this.visible);
    }

    private draw(): void {
        const { scene, band } = this.d;
        const root = scene.add.container(0, 0);
        this.root = root;

        root.add(crt(scene, band.x, band.y, band.w, band.h));

        const rows = this.d.rows();
        this.top = Math.min(this.top, this.maxTop);
        const shown = rows.slice(this.top, this.top + this.visible);
        shown.forEach((row, i) => this.drawRow(root, row, band.y + i * ROW_H));

        if (this.needsScroll) this.drawScrollbar(root);

        const shade = scene.add.graphics();
        shade.fillStyle(0xffffff, 0.10).fillRect(band.x, band.y, this.rowW, ROW_H);
        shade.setVisible(false);
        root.add(shade);

        const zone = scene.add.zone(band.x, band.y, band.w, band.h)
            .setOrigin(0, 0).setInteractive();
        root.add(zone);

        const slotAt = (designY: number): number => {
            const i = Math.floor((designY - band.y) / ROW_H);
            return i >= 0 && i < shown.length ? i : -1;
        };

        zone.on("pointerdown", (p: Phaser.Input.Pointer) => {
            this.dragging = true; this.dragged = 0; this.lastPtrY = this.designY(p);
            const i = slotAt(this.designY(p));
            if (i >= 0) { shade.y = i * ROW_H; shade.setVisible(true); }
        });
        zone.on("pointermove", (p: Phaser.Input.Pointer) => {
            if (!this.dragging) return;
            const y = this.designY(p);
            const dy = y - this.lastPtrY;
            this.dragged += Math.abs(dy);
            if (this.dragged > DRAG_SLOP) shade.setVisible(false);
            if (Math.abs(dy) >= ROW_H && this.needsScroll) {
                this.lastPtrY = y;
                this.scrollBy(dy > 0 ? -1 : 1);
            }
        });
        const release = (p: Phaser.Input.Pointer) => {
            if (!this.dragging) return;
            this.dragging = false;
            shade.setVisible(false);
            if (this.dragged > DRAG_SLOP) return;
            const i = slotAt(this.designY(p));
            const row = i >= 0 ? shown[i] : undefined;
            if (row) this.d.onPick(row.stock.id);
        };
        zone.on("pointerup", release);
        zone.on("pointerout", () => { this.dragging = false; shade.setVisible(false); });
    }

    private scrollBy(rows: number): void {
        const next = Math.max(0, Math.min(this.maxTop, this.top + rows));
        if (next === this.top) return;
        this.top = next;
        this.close();
        this.draw();
    }

    /**
     * 오른쪽 스크롤 막대. **줄이 넘칠 때만 선다.**
     *
     * 누르는 물건이 아니라 **읽는 물건**이다 — 끄는 것은 목록 위 아무 데서나 되고,
     * 이건 「지금 어디쯤이고 얼마나 더 있는가」를 말한다. 죽은 버튼이 아닌 이유가 그것이다.
     */
    private drawScrollbar(root: Phaser.GameObjects.Container): void {
        const { scene, band } = this.d;
        const total = this.d.rows().length;
        const x = band.x + band.w - SCROLL_W;
        const h = this.visible * ROW_H;

        root.add(bevel(scene, x, band.y, SCROLL_W, h, { face: C.panelLo, sunken: true }));
        const thumbH = Math.max(20, Math.round((h * this.visible) / total));
        const t = this.maxTop > 0 ? this.top / this.maxTop : 0;
        root.add(bevel(scene, x + 1, band.y + Math.round(t * (h - thumbH)), SCROLL_W - 2, thumbH));
    }

    private drawRow(root: Phaser.GameObjects.Container, row: StockRow, y: number): void {
        const { scene, band } = this.d;
        const width = this.rowW;
        const x = band.x;
        const f = fontOf(scene);
        const up = row.changePct >= 0;
        const col = up ? S.up : S.down;

        const picked = row.stock.id === this.d.selectedId();
        const mine = row.stock.id === this.d.researchedId();

        const g = scene.add.graphics();
        if (picked) {
            g.fillStyle(C.bar, 1).fillRect(x, y, width, ROW_H);
        }
        if (row.shares > 0) {
            g.fillStyle(C.gold, 1).fillRect(x, y, 3, ROW_H);
        }
        g.lineStyle(1, C.grid, 1).lineBetween(x, y + ROW_H, x + width, y + ROW_H);
        root.add(g);

        const ink = picked ? S.barInk : S.ink;
        const dim = picked ? "#a8bcd8" : S.inkDim;

        const name = mkText(scene, x + PAD, y + 9, row.stock.name, {
            fontFamily: f, fontSize: `${FS.sm}px`, color: ink,
        });
        root.add(name);
        root.add(mkText(scene, x + PAD + name.displayWidth + 6, y + 11,
            `β${row.stock.beta.toFixed(1)}`, {
            fontFamily: f, fontSize: `${FS.xs}px`, color: dim,
        }));
        if (mine) {
            root.add(mkText(scene, x + width - PAD, y + 34, st("list.researched"), {
                fontFamily: f, fontSize: `${FS.xs}px`, color: S.up,
            }).setOrigin(1, 0));
        }

        root.add(mkText(scene, x + width - PAD - 62, y + 9, price(row.price), {
            fontFamily: f, fontSize: `${FS.sm}px`, color: col,
        }).setOrigin(1, 0));
        root.add(mkText(scene, x + width - PAD, y + 9,
            `${up ? "+" : ""}${row.changePct.toFixed(1)}%`, {
            fontFamily: f, fontSize: `${FS.sm}px`, color: col,
        }).setOrigin(1, 0));

        const sub = row.isNew ? st("list.newListing") : row.stock.blurb;
        root.add(mkText(scene, x + PAD, y + 32, sub, {
            fontFamily: f, fontSize: `${FS.xs}px`, color: row.isNew ? S.gold : dim,
        }));
        if (row.shares > 0 && !mine) {
            const p = row.pnlPct;
            root.add(mkText(scene, x + width - PAD, y + 32,
                st("sharesPnl", { shares: row.shares, sign: p >= 0 ? "+" : "", pct: p.toFixed(0) }), {
                fontFamily: f, fontSize: `${FS.xs}px`, color: S.gold,
            }).setOrigin(1, 0));
        }
    }
}
