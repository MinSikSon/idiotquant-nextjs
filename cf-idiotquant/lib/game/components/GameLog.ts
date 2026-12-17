
import Phaser from "phaser";
import { C, S, FS, LOG, cells, fontOf, mkText, pxOf, wrapCells, type LogKind } from "@/lib/game/ui/theme";
import { st } from "@/lib/game/i18n";

export interface LogEntry {
    turn: number;
    kind: LogKind;
    text: string;
}

export interface GameLogOpts {
    x: number;
    y: number;
    width: number;
    height: number;
    onOpen?: () => void;
}

const TAP_SLOP = 6;

const ROW = FS.xs + 5;
const PADX = 10;
const PADY = 8;
const CHIP_W = 3;
const CONT_INDENT = 8;

interface Line {
    text: string;
    kind: LogKind;
    cont: boolean;
}

export class GameLog extends Phaser.GameObjects.Container {
    private readonly boxW: number;
    private readonly boxH: number;
    private readonly rows: number;

    private bg: Phaser.GameObjects.Graphics;
    private chips: Phaser.GameObjects.Graphics;
    private lines: Phaser.GameObjects.Text[] = [];
    private moreLabel: Phaser.GameObjects.Text;

    private entries: LogEntry[] = [];
    private view: Line[] = [];
    private scroll = 0;
    private readonly hint: string;

    constructor(scene: Phaser.Scene, o: GameLogOpts) {
        super(scene, o.x, o.y);
        this.boxW = o.width;
        this.boxH = o.height;
        this.rows = Math.max(1, Math.floor((this.boxH - PADY * 2) / ROW));
        this.hint = o.onOpen ? st("log.all") : "";

        this.bg = scene.add.graphics();
        this.bg.lineStyle(1, C.line, 1);
        this.bg.beginPath();
        this.bg.moveTo(0, this.boxH - 0.5);
        this.bg.lineTo(this.boxW, this.boxH - 0.5);
        this.bg.strokePath();

        this.chips = scene.add.graphics();

        for (let i = 0; i < this.rows; i++) {
            const t = mkText(scene, PADX + CHIP_W + 6, PADY + i * ROW, "", {
                fontFamily: fontOf(scene), fontSize: `${FS.xs}px`, color: S.inkDim,
            });
            this.lines.push(t);
        }

        this.moreLabel = mkText(scene, this.boxW - PADX, this.boxH - PADY - FS.xs, "", {
            fontFamily: fontOf(scene), fontSize: `${FS.xs}px`, color: S.gold,
        }).setOrigin(1, 0);

        this.add([this.bg, this.chips, ...this.lines, this.moreLabel]);

        const zone = scene.add.zone(0, 0, this.boxW, this.boxH).setOrigin(0, 0)
            .setInteractive({ useHandCursor: true, draggable: true });
        let anchor = 0;
        const k = pxOf(scene);
        zone.on("dragstart", () => { anchor = this.scroll; });
        zone.on("drag", (_p: Phaser.Input.Pointer, _x: number, _y: number) => {
            const dy = (_p.y - _p.downY) / k;
            this.setScroll(anchor + Math.round(dy / ROW));
        });
        zone.on("pointerup", (p: Phaser.Input.Pointer) => {
            if (!o.onOpen) return;
            if (Math.abs(p.x - p.downX) / k > TAP_SLOP) return;
            if (Math.abs(p.y - p.downY) / k > TAP_SLOP) return;
            o.onOpen();
        });
        this.add(zone);

        scene.add.existing(this);
    }

    get visibleRows(): number {
        return this.rows;
    }

    setEntries(entries: LogEntry[], keepScroll = false): void {
        this.entries = entries;
        this.fold();
        if (!keepScroll) this.scroll = 0;
        this.render();
    }

    private fold(): void {
        const room = Math.floor(
            (this.boxW - PADX * 2 - CHIP_W - 6 - CONT_INDENT) / (FS.xs * 0.6));
        this.view = [];
        for (const e of [...this.entries].reverse()) {
            const whole = e.turn > 0 ? st("log.turnLine", { turn: e.turn, text: e.text }) : e.text;
            const folded = wrapCells(whole, room);
            for (let i = 0; i < folded.length; i++) {
                this.view.push({ text: folded[i], kind: e.kind, cont: i > 0 });
            }
        }
    }

    private setScroll(v: number): void {
        const max = Math.max(0, this.view.length - this.rows);
        const next = Math.max(0, Math.min(max, v));
        if (next === this.scroll) return;
        this.scroll = next;
        this.render();
    }

    private render(): void {
        this.chips.clear();

        this.moreLabel.setText(this.scroll > 0 ? `↓ ${this.scroll}` : this.hint);
        const gutter = this.moreLabel.text ? this.moreLabel.displayWidth + 8 : 0;

        const shown = this.view.slice(this.scroll, this.scroll + this.rows);

        this.lines.forEach((t, i) => {
            const ln = shown[i];
            if (!ln) { t.setText(""); return; }
            const skin = LOG[ln.kind];
            t.setX(PADX + CHIP_W + 6 + (ln.cont ? CONT_INDENT : 0));
            t.setText(i === this.rows - 1 ? this.clip(ln.text, gutter) : ln.text)
                .setColor(skin.ink);
            this.chips.fillStyle(skin.chip, 1)
                .fillRect(PADX, t.y + 2, CHIP_W, FS.xs + 1);
        });
    }

    private clip(s: string, gutter: number): string {
        if (gutter <= 0) return s;
        const room = Math.floor((this.boxW - PADX * 2 - CHIP_W - 6 - gutter) / (FS.xs * 0.6));
        if (cells(s) <= room) return s;
        let used = 0;
        let n = 0;
        for (const ch of s) {
            const c = ch.charCodeAt(0) > 0x1100 ? 2 : 1;
            if (used + c > room - 1) break;
            used += c;
            n += ch.length;
        }
        return `${s.slice(0, n)}…`;
    }
}
