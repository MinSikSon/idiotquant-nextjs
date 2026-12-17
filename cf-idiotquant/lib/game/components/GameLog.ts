// 로그 — 무슨 일이 있었는지가 쌓이는 채팅창.
//
// ── 왜 한 줄짜리 뉴스가 아니라 이것인가 ─────────────────────────
// 예전에는 화면 맨 위에 한 줄이 있었고 다음 일이 일어나면 덮였다. 그래서 "얼마에 샀고
// 수수료를 얼마 냈는지" 를 보려면 그 순간을 놓치지 않아야 했고, 놓치면 영영 못 봤다.
//
// 지금은 **쌓인다.** 새 줄이 위에 붙고 오래된 것이 아래로 밀려 난다 — 최신 소식을
// 먼저 읽는 기록판이다.
// 밀려 나간 줄도 사라지지는 않아서 드래그로 되감을 수 있고, 칸을 톡 누르면 화면 가득
// 펼쳐진다(`onOpen`). 판 위의 이 칸은 석 줄이라 되감기만으로는 스무 줄을 못 읽는다.
//
// ── 긴 기록은 자르지 않고 접는다 ────────────────────────────────
// 한때는 칸을 넘는 글자를 「…」로 잘랐다. 줄 높이를 고르게 두어야 "몇 줄이 들어가는가"
// 를 셀 수 있고, 그래야 되감기가 줄 단위로 잡힌다는 이유였다.
//
// 그런데 **잘리는 쪽이 대개 값이었다.** 「현대전자에게 240주를 권했다. 근거는 「반도체…」
// — 무엇을 근거로 권했는지가 통째로 사라진다. 로그는 그것을 보라고 있는 자리다.
//
// 접어도 줄 높이는 여전히 고르다. 세는 단위가 **기록 하나에서 줄 하나로** 바뀔 뿐이라,
// 되감기도 그대로 줄 단위다. 접는 셈은 `theme.wrapCells` 가 한다.
//
// 이 파일은 **무엇을 적을지 모른다.** 줄과 갈래를 받아 그릴 뿐이라, 로그를 하나 더
// 남기고 싶을 때 여기를 안 고친다.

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
        // 기록 하나 안의 접힌 줄 순서는 유지하고, 기록 묶음만 최신순으로 뒤집는다.
        // 전체 줄을 reverse하면 긴 최신 기록의 뒷줄이 제목보다 먼저 나오는 문제가 생긴다.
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
