
import Phaser from "phaser";
import {
    StockEngine, SEED_CASH, ENERGY_MAX, regimeLabel, type TradeMark,
} from "@/lib/game/core/StockEngine";
import { CHAPTERS, TOTAL_TURNS } from "@/lib/game/core/chapters";
import {
    CLIENTS, clientAt, entrustAmount, needOf, type Client,
} from "@/lib/game/core/clients";
import { checkSay, oddsPct, roll, type Check } from "@/lib/game/core/check";
import {
    LIVING_COST, PARTTIME_ENERGY, PARTTIME_PAY, SHORTFALL_DEBT,
} from "@/lib/game/core/wallet";
import {
    decay, clampEnergy, energyDelta, energyReason, ENERGY_DECAY, ENERGY_PERSUADED,
} from "@/lib/game/core/energy";
import {
    researchBuff, verdictOf, worthRecommending, RESEARCH_COST,
} from "@/lib/game/core/research";
import { EMPTY_FACTS, type SituationFacts } from "@/lib/game/core/situations";
import {
    recommendBlock, researchBlock, sellBlock, blockSay,
    type OrderBlock, type ResearchBlock,
} from "@/lib/game/core/orders";
import {
    loadMemory, saveMemory, remember, regress, endReasonOf, breaksLoop, type Memory,
} from "@/lib/game/core/progress";
import { recordChapter, recordRepay, recordRun, recordWage } from "@/lib/game/core/career";
import {
    chapterStrip, noteTurn, notedCount, recallAt, recallSay, worthResearching,
} from "@/lib/game/core/chronicle";
import {
    cutStartRun, cutRegress, cutEnded, cutToOffice, cutOnChapterEnd, cutToPark,
    type ClientId, type Cut,
} from "@/lib/game/core/interlude";
import { drawInterlude } from "@/lib/game/components/Interlude";
import { preloadArt, sliceArt, drawArt, ART_VEIL_BACK, type ArtKey } from "@/lib/game/ui/art";
import { barFrac, barScale, ledgerOf } from "@/lib/game/core/ledger";
import type { EndReason, MarketRead, Regime, TurnBuff } from "@/lib/game/core/types";
import { PixelCandleChart } from "@/lib/game/components/PixelCandleChart";
import { GameLog, type LogEntry } from "@/lib/game/components/GameLog";
import { StockList, type StockRow } from "@/lib/game/components/StockList";
import { StockSheet } from "@/lib/game/components/StockSheet";
import {
    ACTION_FRAMED_MIN, BTN, C, CLIENT_ROW, FS, MIN_FS, PAD, S, STACK, bandsOf, cells,
    fitRows, fontOf, mkText, money, pressable, pxOf, setSize, stackPlan,
    type Band, type Bands, type LogKind,
} from "@/lib/game/ui/theme";
import { st } from "@/lib/game/i18n";
import { DIE, TITLE_H, bevel, btnFace, crt, die, skinOf, winFrame } from "@/lib/game/ui/win95";

interface ButtonDef {
    label: string;
    short?: string;
    sub: string;
    primary?: boolean;
    on: (() => void) | null;
}

type Screen = "title" | "home" | "office" | "market" | "ledger" | "park" | "ending";

type BarSeg = [number, number];

type LedgerRow = [string, string, string, boolean, BarSeg[]?];

interface LedgerBlock {
    head: string;
    note: string;
    tint: number;
    rows: LedgerRow[];
    flow?: string;
}

const CHRON_H = 42;

const LOG_KEEP = 200;
const CHIP_SLOTS = 5;

export class TradingScene extends Phaser.Scene {
    private memory!: Memory;
    private engine!: StockEngine;
    private facts!: SituationFacts;

    private place: Screen = "title";
    private W = 390;
    private H = 844;
    private bands!: Bands;

    private junk: Phaser.GameObjects.GameObject[] = [];
    private chart: PixelCandleChart | null = null;
    private logView: GameLog | null = null;
    private list: StockList | null = null;
    private sheet: StockSheet | null = null;

    private entries: LogEntry[] = [];
    private client: Client | null = null;
    private lastCheck: Check | null = null;
    private recommendedThisTurn = false;
    private actedThisTurn = false;
    private pending: { id: string; thesis: string | null; client: Client; cost: number } | null = null;
    private traded = false;
    private mark: {
        trades: TradeMark;
        recommended: boolean;
        acted: boolean;
        pending: { id: string; thesis: string | null; client: Client; cost: number } | null;
        facts: SituationFacts;
        logLen: number;
    } | null = null;
    private read: MarketRead | null = null;
    private researched: string | null = null;
    private gone: string[] = [];
    private ending: EndReason | null = null;
    private cut: Cut | null = null;

    constructor() { super("trading"); }


    preload() { preloadArt(this); }

    create() {
        sliceArt(this);
        this.memory = loadMemory();
        this.measure();
        this.newRun(null);

        this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
            this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
        });

        this.redraw();
    }

    private onResize(): void { this.measure(); this.redraw(); }

    private newRun(cut: Cut | null): void {
        this.engine = new StockEngine((Math.random() * 0xffffffff) >>> 0, SEED_CASH);
        this.facts = { ...this.memory.facts };
        this.gone = [];
        this.ending = null;
        this.entries = [];
        this.go("title", cut);
    }

    private beginRun(): void {
        this.go("home", cutStartRun(this.engine.chapter, this.memory.cycle, {
            entrusted: this.engine.equity,
            wallet: this.engine.player.wallet,
            debtToCome: this.engine.chapter.debtOnEnd ?? 0,
        }, money));
    }

    private go(to: Screen, cut: Cut | null): void {
        this.list = null; this.sheet = null;
        this.place = to;
        this.cut = cut;
        this.cameras.main.fadeIn(180);
        this.redraw();
    }

    private buff(): TurnBuff {
        const s = this.researched ? this.engine.stockOf(this.researched) : null;
        return researchBuff(s?.name ?? null);
    }

    private research(id: string): void {
        if (id !== this.engine.focus) return;
        if (this.researchBlock() !== "none") return;
        const stock = this.engine.stockOf(id);
        if (!stock) return;

        this.researched = id;
        this.engine.player.energy = clampEnergy(this.engine.player.energy - RESEARCH_COST, ENERGY_MAX);
        this.engine.setFocus(id);
        this.read = this.engine.read(this.buff());
        this.actedThisTurn = true;
        this.pushLog(st("log.researched", { name: stock.name, cost: RESEARCH_COST }), "card");

        this.redraw();
    }

    private dismissCut(): void {
        this.cut = null;
        this.redraw();
    }

    private measure(): void {
        const k = pxOf(this);
        this.W = this.scale.width / k;
        this.H = this.scale.height / k;
        this.cameras.main.setZoom(k).centerOn(this.W / 2, this.H / 2);
        this.bands = bandsOf(this.W, this.H);
    }


    private redraw(): void {
        for (const o of this.junk) o.destroy();
        this.junk = [];
        this.chart?.destroy(); this.chart = null;
        this.logView?.destroy(); this.logView = null;
        this.list?.close(); this.list = null;
        this.sheet?.close(); this.sheet = null;

        this.cameras.main.setBackgroundColor(S.bg);
        if (this.place === "title") this.drawTitle();
        else if (this.place === "ending") this.drawEnding();
        else if (this.place === "home") this.drawHome();
        else if (this.place === "park") this.drawPark();
        else if (this.place === "market") this.drawStockList();
        else if (this.place === "ledger") this.drawLedger();
        else this.drawOffice();

        if (this.cut) {
            for (const o of drawInterlude(this, this.cut, this.W, this.H, () => this.dismissCut())) {
                this.keep(o);
            }
        }
    }

    private get placeBar(): Band {
        const h = Math.min(this.bands.action.h, Math.max(64, Math.round(this.H * 0.17)));
        return { x: 0, y: this.H - h, w: this.W, h };
    }

    private keep<T extends Phaser.GameObjects.GameObject>(o: T): T { this.junk.push(o); return o; }

    private drop(o: Phaser.GameObjects.GameObject): void {
        const at = this.junk.indexOf(o);
        if (at >= 0) this.junk.splice(at, 1);
        o.destroy();
    }

    private text(x: number, y: number, s: string, size: number, color: string, origin = 0): Phaser.GameObjects.Text {
        const t = mkText(this, x, y, s, { fontFamily: fontOf(this), fontSize: `${size}px`, color });
        t.setOrigin(origin, 0);
        return this.keep(t);
    }

    private textFit(
        x: number, y: number, str: string, size: number, color: string, origin: number, room: number,
    ): Phaser.GameObjects.Text {
        const t = this.text(x, y, str, size, color, origin);
        if (room > 0 && t.displayWidth > room) {
            setSize(this, t, Math.max(MIN_FS, Math.floor(size * (room / t.displayWidth))));
        }
        return t;
    }

    private textClip(
        x: number, y: number, str: string, size: number, color: string, origin: number, room: number,
    ): Phaser.GameObjects.Text {
        const t = this.text(x, y, str, size, color, origin);
        if (room <= 0 || t.displayWidth <= room) return t;
        let cut = str;
        while (cut.length > 1 && t.displayWidth > room) {
            cut = cut.slice(0, -1);
            t.setText(`${cut}…`);
        }
        return t;
    }

    private rect(x: number, y: number, w: number, h: number, color: number, alpha = 1): Phaser.GameObjects.Graphics {
        const g = this.add.graphics();
        g.fillStyle(color, alpha).fillRect(x, y, w, h);
        return this.keep(g);
    }

    private placeArt(
        key: ArtKey, x: number, y: number, side: number, name: string,
        nameColor: string = S.gold, caption?: string,
    ): void {
        this.keep(crt(this, x, y, side, side));
        const art = drawArt(this, key, x + 2, y + 2, side - 4, side - 4);
        for (const o of art ?? []) this.keep(o);

        if (art) {
            if (caption && side >= 120) {
                this.text(x + side / 2, y + side - 20, caption, FS.xs, nameColor, 0.5);
            }
            return;
        }
        this.text(x + side / 2, y + side / 2 - FS.xxl / 2, name,
            side >= 140 ? FS.xxl : FS.xl, nameColor, 0.5);
        if (side >= 120) this.text(x + side / 2, y + side - 20, st("artPlaceholder"), FS.xs, S.inkDim, 0.5);
    }

    private paper(title: string): Band {
        const bar = this.placeBar;
        const top = this.bands.strip.h;
        const win = winFrame(this, 2, top, this.W - 4, Math.max(0, bar.y - top), title);
        for (const o of win.parts) this.keep(o);
        return win.body;
    }

    private crtRows(body: Band, rows: Array<[string, string, string]>): number {
        const h = rows.length * 20 + 8;
        const y = body.y + body.h - h - 2;
        this.keep(crt(this, body.x + 3, y, body.w - 6, h));
        let ry = y + 6;
        for (const [k, v, col] of rows) {
            this.text(body.x + 11, ry, k, FS.xs, S.inkDim);
            this.textFit(body.x + body.w - 11, ry, v, FS.xs, col, 1, body.w / 2);
            ry += 20;
        }
        return y;
    }

    private crtLine(body: Band, y: number, str: string, size: number, color: string): number {
        const h = size + 12;
        this.keep(crt(this, body.x + 3, y, body.w - 6, h));
        this.textFit(body.x + body.w / 2, y + 6, str, size, color, 0.5, body.w - 24);
        return h + 8;
    }

    private artFit(
        body: Band, rowsTop: number, share: number, textH: number,
    ): { side: number; top: number } {
        const room = rowsTop - body.y - 12;
        const side = Math.max(56, Math.min(
            Math.round(room * share), body.w - 16, Math.max(0, room - textH - 12)));
        const top = body.y + 6 + Math.max(0, Math.round((room - side - 12 - textH) / 2));
        return { side, top };
    }

    private tap(x: number, y: number, w: number, h: number, fn: () => void): void {
        const { zone, shade } = pressable(this, x, y, w, h, [], fn);
        this.keep(shade);
        this.keep(zone);
    }


    private drawBanner(sub: string, stats = true, onOpen?: () => void): void {
        const b = this.bands.strip;
        this.rect(b.x, b.y, b.w, b.h, C.banner, 1);
        this.rect(b.x, b.y + b.h - 1, b.w, 1, C.edge, 1);

        const title = this.text(b.x + PAD, b.y + 5, "IMF", FS.md, S.title);
        this.textFit(b.x + b.w - PAD, b.y + 7, sub, FS.xs, S.barInk, 1,
            b.w - PAD * 2 - title.displayWidth - 10);

        if (!stats || b.h < 48) return;

        const cy = b.y + b.h - 22;
        const ROW_H = 18;
        let crtW = b.w - PAD * 2;

        if (onOpen) {
            const label = st("ledgerOpen");
            const bw = Math.round(cells(label) * FS.xs * 0.62) + 14;
            const bx = b.x + b.w - PAD - bw;
            const face = bevel(this, bx, cy, bw, ROW_H, { face: C.panel });
            const text = this.text(bx + bw / 2, cy + ROW_H / 2 - FS.xs / 2,
                label, FS.xs, S.faceInk, 0.5);
            this.keep(face);
            const { zone, shade } = pressable(this, b.x, b.y, b.w, b.h, [face, text], onOpen);
            this.keep(shade);
            this.keep(zone);
            crtW -= bw + 5;
        }

        this.keep(crt(this, b.x + PAD, cy, crtW, ROW_H));
        const x0 = b.x + PAD + 6;
        const xr = b.x + PAD + crtW - 6;
        const ty = cy + 9 - FS.xs / 2;
        const rightEdge = xr;

        const debt = this.engine.player.debt;
        const debtT = this.text(rightEdge, ty, debt > 0 ? st("debtNeg", { money: money(debt) }) : st("noDebt"),
            FS.xs, debt > 0 ? S.down : S.up, 1);

        const wallet = this.engine.player.wallet;
        const walletX = rightEdge - debtT.displayWidth - 8;
        const walletT = this.text(walletX, ty, st("walletDot", { money: money(wallet) }),
            FS.xs, wallet < LIVING_COST ? S.down : S.inkDim, 1);
        const walletLeft = walletX - walletT.displayWidth;

        const energy = this.engine.player.energy;
        const on = Math.round((energy / ENERGY_MAX) * 10);
        const bw = 5, gap = 2;
        const barsW = 10 * bw + 9 * gap;
        const col = energy <= 10 ? C.danger : energy <= 30 ? C.gold : C.up;
        const label = this.text(x0, ty, st("energy"), FS.xs, S.inkDim);
        const bx = x0 + label.displayWidth + 6;
        for (let i = 0; i < 10; i++) {
            this.rect(bx + i * (bw + gap), cy + 4, bw, 10, i < on ? col : 0x16211f, 1);
        }
        if (bx + barsW + 6 > walletLeft) {
            walletT.destroy();
        } else if (bx + barsW + 34 < walletLeft) {
            this.text(bx + barsW + 6, ty, `${energy}`, FS.xs, S.ink);
        }
    }


    private static get HOW(): string[] {
        return [
            st("how.debt"),
            st("how.persuade"),
            st("how.fee"),
            st("how.wallet"),
        ];
    }

    private drawTitle(): void {
        const m = this.memory;
        const first = m.cycle <= 1;
        const bar = this.placeBar;

        this.drawBanner(st("title.banner"), false);
        const body = this.paper(first ? st("title.newCycle") : st("cycleN", { cycle: m.cycle }));
        if (body.h <= 0) return;

        const rows: Array<[string, string, string]> = [
            [st("cycle"), st("cycleN", { cycle: m.cycle }), S.ink],
            [st("title.furthest"), CHAPTERS[m.bestChapter]?.year ?? CHAPTERS[0]!.year, S.ink],
            [st("repaidTotal"), money(m.career.repaid), m.career.repaid > 0 ? S.up : S.ink],
        ];
        const noted = notedCount(m.chronicle);
        if (noted > 0) rows.push([st("chronicle"), st("title.noted", { noted, total: TOTAL_TURNS }), S.neon]);
        if (m.escaped) rows.push([st("title.cleared"), st("title.doneBefore"), S.gold]);
        const rowsTop = this.crtRows(body, rows);

        const { side, top } = this.artFit(body, rowsTop, 0.62,
            FS.sm + 12 + TradingScene.HOW.length * (FS.xs + 6));
        this.placeArt("title", body.x + (body.w - side) / 2, top, side, "IMF", S.gold);

        let y = top + side + 12;
        const line = first
            ? st("title.first")
            : m.escaped
                ? st("title.escaped")
                : st("title.again");
        if (y + FS.sm <= rowsTop) {
            this.textFit(body.x + body.w / 2, y, line, FS.sm, S.faceInk, 0.5, body.w - 16);
            y += FS.sm + 12;
        }

        for (const how of TradingScene.HOW) {
            if (y + FS.xs > rowsTop - 4) break;
            this.textFit(body.x + body.w / 2, y, how, FS.xs, S.faceDim, 0.5, body.w - 16);
            y += FS.xs + 6;
        }

        this.buttons([
            { label: first ? st("title.start") : st("title.restart"), sub: st("cycleN", { cycle: m.cycle }),
              primary: true, on: () => this.beginRun() },
        ], bar);
    }

    private drawEnding(): void {
        const m = this.memory;
        const bar = this.placeBar;

        this.drawBanner(st("ending.banner"), false);
        const body = this.paper(st("ending.title"));
        if (body.h <= 0) return;

        const rowsTop = this.crtRows(body, [
            [st("ending.loops"), st("cycleN", { cycle: m.cycle }), S.gold],
            [st("repaidTotal"), money(m.career.repaid), S.up],
            [st("debtLeft"), "0", S.up],
        ]);

        const { side, top } = this.artFit(body, rowsTop, 0.54, FS.lg + 20 + 3 * (FS.xs + 6));
        this.placeArt("park-debtCleared", body.x + (body.w - side) / 2, top, side,
            st("park.title"), S.up, st("end.debtCleared.title"));

        let y = top + side + 10;
        if (y + FS.lg + 12 <= rowsTop) y += this.crtLine(body, y, st("ending.allRepaid"), FS.lg, S.up);

        for (const line of [
            st("ending.line1"),
            st("anywhere"),
            st("ending.line3"),
        ]) {
            if (y + FS.xs > rowsTop - 4) break;
            this.textFit(body.x + body.w / 2, y, line, FS.xs, S.faceDim, 0.5, body.w - 16);
            y += FS.xs + 6;
        }

        this.buttons([
            { label: st("ending.fromStart"), sub: st("ending.memory"), primary: true,
              on: () => this.goBack("debtCleared") },
        ], bar);
    }


    private drawHome(): void {
        const ch = this.engine.chapter;
        this.drawBanner(st("home.banner", { year: ch.year, cycle: this.memory.cycle }));
        const bar = this.placeBar;
        const body = this.paper(st("home.title"));
        if (body.h <= 0) return;

        const rowsTop = this.crtRows(body, [
            [st("cycle"), st("cycleN", { cycle: this.memory.cycle }), S.ink],
            [st("entrusted"), money(this.engine.equity), S.ink],
            [st("wallet"), money(this.engine.player.wallet),
                this.engine.player.wallet < LIVING_COST ? S.down : S.up],
        ]);

        const { side, top } = this.artFit(body, rowsTop, 0.64,
            ch.narration.length * (FS.sm + 7));
        this.placeArt("home", body.x + (body.w - side) / 2, top, side, st("home.title"));

        let y = top + side + 12;
        for (const line of ch.narration) {
            if (y + FS.sm > rowsTop - 4) break;
            this.textFit(body.x + body.w / 2, y, line, FS.sm, S.faceInk, 0.5, body.w - 16);
            y += FS.sm + 7;
        }

        this.buttons([
            { label: st("home.toOffice"), sub: st("home.yearTitle", { year: ch.year, title: ch.title }), primary: true,
              on: () => this.leaveHome() },
        ], bar);
    }

    private leaveHome(): void {
        this.entries = [];
        this.pushLog(st("log.openedOffice", { year: this.engine.chapter.year }), "turn");
        this.go("office", cutToOffice(this.engine.chapter));
        this.beginTurn();
    }


    private drawOffice(): void {
        const e = this.engine;
        const ch = e.chapter;
        this.drawBanner(st("turnBanner", { year: ch.year, max: e.player.maxTurns, turn: e.player.currentTurn }),
            true, () => { this.place = "ledger"; this.redraw(); });
        this.drawLog();
        this.drawSheet();
        this.drawActions();
    }

    private drawLog(): void {
        const b = this.bands.log;
        if (b.h <= 0) return;

        const win = this.frame(b, st("news"));
        const body = win.body;
        if (body.h <= 0) return;

        const c = this.client;
        const rowH = Math.min(CLIENT_ROW, body.h);
        this.rect(body.x + 4, body.y + 3, 3, rowH - 6, c ? C.bar : C.down, 1);

        const faceH = rowH - 6;
        const face = c && rowH >= 34
            ? drawArt(this, `client-${c.id as ClientId}`, body.x + 10, body.y + 3, faceH, faceH,
                { veil: 0, tint: C.panel })
            : null;
        for (const o of face ?? []) this.keep(o);

        const tx = body.x + 13 + (face ? faceH + 6 : 0);
        const cueW = c && rowH >= 34 ? this.drawCheckCue(body, rowH) : 0;
        const room = body.x + body.w - 4 - tx - cueW;
        if (!c) {
            this.text(tx, body.y + rowH / 2 - FS.xs / 2, st("office.nobody"), FS.xs, "#7a2f2f");
        } else if (rowH >= 34) {
            this.textClip(tx, body.y + 2, c.name, FS.xs, S.faceInk, 0, room);
            const said = this.lastCheck
                ? `${this.lastCheck.total} ${this.lastCheck.ok ? "≥" : "<"} ${this.lastCheck.need}`
                    + ` — ${this.lastCheck.ok ? st("office.accepted") : st("office.refused")}`
                : c.blurb;
            const ink = this.lastCheck ? (this.lastCheck.ok ? S.up : S.down) : S.faceDim;
            this.textClip(tx, body.y + 19, said, FS.xs, ink, 0, room);
        } else {
            this.textClip(tx, body.y + rowH / 2 - FS.xs / 2, c.name, FS.xs, S.faceInk, 0, room);
        }

        const logY = body.y + rowH;
        const logH = body.h - rowH;
        if (logH <= 4) return;
        this.keep(crt(this, body.x, logY, body.w, logH));

        const art = drawArt(this, "office", body.x + 1, logY + 1, body.w - 2, logH - 2,
            { veil: ART_VEIL_BACK, cover: true });
        for (const o of art ?? []) this.keep(o);
        this.logView = new GameLog(this, { x: body.x, y: logY, width: body.w, height: logH });
        this.add.existing(this.logView);
        this.logView.setEntries(this.entries.slice(-LOG_KEEP));
    }

    private frame(b: Band, title: string, note?: { text: string; color?: string }): { body: Band } {
        const win = winFrame(this, b.x + 2, b.y, b.w - 4, b.h, title, note);
        for (const o of win.parts) this.keep(o);
        return { body: win.body };
    }

    private drawSheet(): void {
        const b = this.bands.market;
        if (b.h <= 0) return;

        const eq = this.engine.equity;

        const win = this.frame(b, st("office.holdings"), {
            text: money(eq),
            color: eq >= this.engine.chapterStart ? S.barInk : S.down,
        });

        this.sheet = new StockSheet({
            scene: this,
            band: win.body,
            row: () => this.rowOf(this.engine.focus),
            read: () => this.readOf(this.engine.focus),
            recall: () => this.recallNow(),
            researchBlock: () => this.researchBlock(),
            otherThesis: () => this.otherThesis(),
            researchCost: () => RESEARCH_COST,
            block: () => this.orderBlock(),
            sellBlock: () => sellBlock({
                shares: this.rowOf(this.engine.focus)?.shares ?? 0,
                traded: this.traded,
            }),
            clientName: () => this.client?.name ?? st("office.nobodyName"),
            incomingSay: () => {
                if (!this.client) return "";
                const thesis = this.buff().thesis !== null;
                const need = needOf(this.client, thesis);
                const got = entrustAmount(this.client, this.engine.player.energy, thesis);
                return `${need}+ · ${oddsPct(need)}% · ${money(got)}`;
            },
            onResearch: (id: string) => this.research(id),
            onBuy: (id: string) => this.recommend(id),
            onSell: (id: string) => this.sell(id),
        });
        this.sheet.draw();
    }

    private readOf(id: string): MarketRead | null {
        return this.researched === id ? this.read : null;
    }


    private drawStockList(): void {
        const e = this.engine;
        this.drawBanner(st("turnBanner", { year: e.chapter.year, max: e.player.maxTurns, turn: e.player.currentTurn }));

        const bar = this.placeBar;
        const top = this.bands.strip.h;
        const th = this.buff().thesis;
        const win = winFrame(this, 2, top, this.W - 4, Math.max(0, bar.y - top),
            st("market.title"),
            th ? { text: st("market.thesis", { thesis: th }), color: S.up } : undefined);
        for (const o of win.parts) this.keep(o);

        this.list = new StockList({
            scene: this,
            band: win.body,
            rows: () => this.stockRows(),
            selectedId: () => this.engine.focus,
            researchedId: () => this.researched,
            onPick: (id: string) => {
                this.engine.setFocus(id);
                this.place = "office";
                this.redraw();
            },
        });
        this.list.open();

        this.buttons([
            { label: st("backToOffice"), sub: st("market.picked", { name: e.focusStock.name }),
              primary: false, on: () => { this.place = "office"; this.redraw(); } },
        ], bar);
    }


    private drawLedger(): void {
        const e = this.engine;
        const ch = e.chapter;
        this.drawBanner(st("turnBanner", { year: ch.year, max: e.player.maxTurns, turn: e.player.currentTurn }));

        const bar = this.placeBar;
        const top = this.bands.strip.h;
        const win = winFrame(this, 2, top, this.W - 4, Math.max(0, bar.y - top), st("ledger.title"));
        for (const o of win.parts) this.keep(o);
        const body = win.body;
        if (body.h <= 0) {
            this.buttons([{ label: st("backToOffice"), sub: "", on: () => this.leaveLedger() }], bar);
            return;
        }

        const L = ledgerOf({
            startEquity: e.chapterStart,
            equity: e.equity,
            cash: e.player.cash,
            peakEquity: e.peakEquity,
            energy: e.player.energy,
            debt: e.player.debt,
            interest: ch.interest,
            debtOnEnd: ch.debtOnEnd ?? 0,
            feePaid: this.memory.career.feePaid,
            wallet: e.player.wallet,
            livingCost: LIVING_COST,
            repaid: this.memory.career.repaid,
        });

        const signed = (v: number) => `${v >= 0 ? "+" : "−"}${money(Math.abs(v))}`;
        const tone = (v: number) => (v >= 0 ? S.up : S.down);
        const { entrusted: en, earned: ea, held: he, owed: ow } = L;

        const allScale = barScale([en.now, he.now, ow.now]);
        const enScale = barScale([en.start, en.now, en.peak]);
        const eaScale = barScale([ea.fee, ea.paid]);
        const owScale = barScale([ow.end, ow.repaid]);
        const oneBar = (v: number, scale: number, col: number): BarSeg[] | undefined =>
            scale > 0 ? [[barFrac(v, scale), col]] : undefined;

        const blocks: LedgerBlock[] = [
            {
                head: st("ledger.glance"), note: st("ledger.glanceNote"), tint: C.lit,
                rows: [
                    [st("entrusted"), money(en.now), S.ink, true, oneBar(en.now, allScale, C.steel)],
                    [st("wallet"), money(he.now), he.now > 0 ? S.up : S.down, true,
                        oneBar(he.now, allScale, C.up)],
                    [st("ledger.owed"), ow.now > 0 ? money(ow.now) : st("none"),
                        ow.now > 0 ? S.down : S.up, true, oneBar(ow.now, allScale, C.down)],
                ],
            },
            {
                head: st("entrusted"), note: st("ledger.clients"), tint: C.steel,
                rows: [
                    [st("ledger.chapterStart"), money(en.start), S.inkDim, false, oneBar(en.start, enScale, C.inkDim)],
                    [st("ledger.thisChapter"), `${signed(en.delta)} · ${en.pct >= 0 ? "+" : ""}${en.pct.toFixed(1)}%`,
                        tone(en.delta), true],
                    [st("ledger.cashStock"), `${money(en.cash)} · ${money(en.invested)}`, S.inkDim, false,
                        enScale > 0
                            ? [[barFrac(en.cash, enScale), C.steel],
                               [barFrac(en.invested, enScale), C.gold]]
                            : undefined],
                    [st("ledger.peak"), money(en.peak), S.inkDim, false, oneBar(en.peak, enScale, C.inkDim)],
                ],
                flow: st("ledger.flowFee", { rate: Math.round(ea.rate * 100) }),
            },
            {
                head: st("ledger.earned"), note: st("ledger.mine"), tint: C.gold,
                rows: [
                    [st("ledger.feeRate"), st("ledger.feeRateVal", { rate: Math.round(ea.rate * 100), energy: e.player.energy }), S.gold, true],
                    [st("ledger.ifEndNow"), ea.fee > 0 ? money(ea.fee) : st("ledger.notGrown"),
                        ea.fee > 0 ? S.up : S.inkDim, true, oneBar(ea.fee, eaScale, C.up)],
                    [st("ledger.paidSoFar"), money(ea.paid), S.inkDim, false, oneBar(ea.paid, eaScale, C.gold)],
                ],
                flow: st("ledger.flowWallet"),
            },
            {
                head: st("wallet"), note: st("ledger.mine"), tint: C.up,
                rows: [
                    [st("ledger.living", { money: money(he.cost) }),
                        he.turns > 0 ? st("ledger.turnsLeft", { turns: he.turns }) : st("ledger.cantPay"),
                        he.turns > 2 ? S.inkDim : S.down, true],
                    ...(ea.fee > 0
                        ? [[st("ledger.atEnd"), money(he.afterFee), S.up, false] as LedgerRow]
                        : []),
                ],
                flow: st("ledger.flowRepay"),
            },
            {
                head: st("ledger.owed"), note: st("ledger.myDebt"), tint: C.down,
                rows: [
                    [st("ledger.now"), ow.now > 0 ? money(ow.now) : st("none"), ow.now > 0 ? S.down : S.up, true,
                        oneBar(ow.now, owScale, C.down)],
                    ...(ow.now > 0 && ch.interest > 0
                        ? [[st("ledger.interest", { rate: Math.round(ch.interest * 100) }), `+${money(ow.interest)}`,
                            S.down, true, oneBar(ow.interest, owScale, C.gold)] as LedgerRow]
                        : []),
                    ...(ow.added > 0
                        ? [[st("ledger.newDebt"), `+${money(ow.added)}`, S.down, true,
                            oneBar(ow.added, owScale, C.inkDim)] as LedgerRow]
                        : []),
                    ...(ow.repaid > 0
                        ? [[st("ledger.repaidSoFar"), money(ow.repaid), S.up, false,
                            oneBar(ow.repaid, owScale, C.up)] as LedgerRow]
                        : []),
                    [st("ledger.atEnd"), ow.end > 0 ? money(ow.end) : st("ledger.paidOff"),
                        ow.end > 0 ? S.down : S.gold, true, oneBar(ow.end, owScale, C.down)],
                ],
            },
        ];

        const stripH = this.chronicleH(body);
        this.drawLedgerBlocks(body, blocks, stripH, y => this.drawChronicleStrip(body, y));

        this.buttons([
            ...(he.canRepay > 0
                ? [{
                    label: st("ledger.repay"), short: st("ledger.repayShort"),
                    sub: st("ledger.fromWallet", { money: money(he.canRepay) }),
                    primary: true, on: () => this.repayAll(),
                }]
                : []),
            { label: st("backToOffice"), sub: st("ledger.yearTurn", { year: ch.year, turn: e.player.currentTurn }),
              primary: he.canRepay <= 0, on: () => this.leaveLedger() },
        ], bar);
    }

    private repayAll(): void {
        const r = this.engine.repayDebt(this.engine.player.wallet);
        if (r.paid <= 0) return;
        this.memory.career = recordRepay(this.memory.career, r.paid);
        saveMemory(this.memory);
        this.pushLog(st("log.repaid", { paid: money(r.paid), debt: money(r.debt) }),
            r.debt > 0 ? "fee" : "up");
        this.redraw();
    }

    private chronicleH(body: Band): number {
        return body.h < CHRON_H + 40 ? 0 : CHRON_H;
    }

    private drawChronicleStrip(body: Band, top: number): void {
        const e = this.engine;
        const turns = e.player.maxTurns;
        const strip = chapterStrip(this.memory.chronicle, e.chapter.id, turns);
        const known = strip.filter(r => r !== null).length;

        const HEAD = 18, CELL = 16;
        this.rect(body.x + 4, top + 5, 3, HEAD - 6, C.neon, 1);
        this.text(body.x + 12, top + 4, st("chronicle"), FS.xs, S.faceInk);
        this.textFit(body.x + body.w - 6, top + 4,
            known > 0 ? st("ledger.known", { known, turns }) : st("ledger.firstYear"),
            FS.xs, known > 0 ? S.faceDim : "#8b6a3a", 1, body.w * 0.6);

        const y = top + HEAD;
        this.keep(crt(this, body.x + 3, y, body.w - 6, CELL + 8));
        const x0 = body.x + 8;
        const room = body.w - 16;
        const cw = room / turns;
        for (let i = 0; i < turns; i++) {
            const r = strip[i];
            const col = r === "bull" ? C.up : r === "bear" ? C.down : r === "chop" ? C.gold : C.grid;
            this.rect(Math.round(x0 + i * cw), y + 4, Math.max(1, Math.round(cw) - 2), CELL, col, 1);
            if (i + 1 === e.player.currentTurn) {
                this.rect(Math.round(x0 + i * cw), y + 4 + CELL - 3, Math.max(1, Math.round(cw) - 2), 3, C.lit, 1);
            }
        }
    }

    private leaveLedger(): void {
        this.place = "office";
        this.redraw();
    }

    private drawRowBars(
        bars: { ry: number; segs: BarSeg[]; label: number; value: number }[],
    ): void {
        const MIN_LANE = 28, H = 6, PAD = 10;
        if (bars.length < 2) return;

        const x0 = Math.max(...bars.map(b => b.label)) + PAD;
        const x1 = Math.min(...bars.map(b => b.value)) - PAD;
        const lane = x1 - x0;
        if (lane < MIN_LANE) return;

        for (const b of bars) {
            const y = b.ry + Math.round((FS.xs - H) / 2) + 1;
            this.rect(x0, y, lane, H, C.grid, 1);
            let x = x0;
            for (const [frac, col] of b.segs) {
                const f = Math.max(0, Math.min(1, frac));
                const w = f > 0 ? Math.max(1, Math.round(lane * f)) : 0;
                if (w > 0) this.rect(x, y, w, H, col, 1);
                x += w;
            }
        }
    }

    private drawLedgerBlocks(
        body: Band, blocks: LedgerBlock[], headH = 0, drawHead?: (y: number) => void,
    ): void {
        const { ROW, HEAD, INNER } = STACK;

        const room = body.h - 4;
        const kept = fitRows(blocks.map(b => b.rows.map(r => r[3])), headH, room);
        blocks.forEach((b, i) => {
            const all = b.rows;
            b.rows = kept[i]!.map(j => all[j]!);
        });

        const shown = blocks.filter(b => b.rows.length > 0);

        const { gap, top } = stackPlan(shown.map(b => b.rows.length), headH, room);

        let y = body.y + 2 + top;
        if (drawHead && headH > 0) { drawHead(y); y += headH + gap; }
        for (const blk of shown) {
            this.rect(body.x + 4, y + 3, 3, HEAD - 6, blk.tint, 1);
            this.text(body.x + 12, y + 2, blk.head, FS.xs, S.faceInk);
            this.textFit(body.x + body.w - 6, y + 2, blk.note, FS.xs, S.faceDim, 1, body.w * 0.6);
            y += HEAD;

            const h = blk.rows.length * ROW + INNER * 2;
            this.keep(crt(this, body.x + 3, y, body.w - 6, h));
            const bars: { ry: number; segs: BarSeg[]; label: number; value: number }[] = [];
            let ry = y + INNER + 2;
            for (const [k, v, ink, , segs] of blk.rows) {
                const kt = this.text(body.x + 11, ry, k, FS.xs, S.inkDim);
                const vt = this.textFit(body.x + body.w - 11, ry, v, FS.xs, ink, 1, body.w * 0.62);
                if (segs) {
                    bars.push({
                        ry, segs,
                        label: kt.x + kt.displayWidth,
                        value: vt.x - vt.displayWidth,
                    });
                }
                ry += ROW;
            }
            this.drawRowBars(bars);
            y += h;

            if (blk.flow && gap >= 26) {
                this.textFit(body.x + body.w / 2, y + Math.round(gap / 2) - FS.xs / 2 - 1,
                    blk.flow, FS.xs, S.faceDim, 0.5, body.w - 20);
            }
            y += gap;
        }
    }

    private drawActions(): void {
        const done = this.recommendedThisTurn;
        const focus = this.engine.focus;

        const canStillResearch = this.researchBlock() === "none";
        const worthBuying = !done
            && this.orderBlock() === "none"
            && this.researched === focus
            && worthRecommending(verdictOf(this.readOf(focus)));
        const memoSaysSkip = this.researched !== focus && !worthResearching(this.recallNow());

        const nothingLeft = (!canStillResearch || memoSaysSkip) && !worthBuying;

        const acts: ButtonDef[] = [
            {
                label: st("act.pick"), short: st("act.pickShort"), sub: "", primary: false,
                on: () => { this.place = "market"; this.redraw(); },
            },
        ];
        if (this.traded) {
            acts.push({ label: st("act.undo"), sub: st("act.toMorning"), primary: false, on: () => this.undoTrades() });
        }
        else if (!done) {
            const broke = this.engine.player.wallet < LIVING_COST;
            acts.push({
                label: st("act.gig"), short: st("act.gigShort"),
                sub: st("act.gigSub", { money: money(PARTTIME_PAY), energy: PARTTIME_ENERGY }),
                primary: broke,
                on: () => this.workShift(),
            });
        }
        acts.push({
            label: st("act.pass"), short: st("act.passShort"),
            sub: done ? st("act.pitchedDecay", { n: ENERGY_DECAY }) : st("act.decay", { n: ENERGY_DECAY }),
            primary: nothingLeft && this.engine.player.wallet >= LIVING_COST,
            on: () => this.endTurn(),
        });
        this.buttons(acts);
    }

    private workShift(): void {
        const pay = this.engine.workShift(PARTTIME_PAY, PARTTIME_ENERGY);
        this.memory.career = recordWage(this.memory.career, pay);
        saveMemory(this.memory);
        this.actedThisTurn = true;
        this.pushLog(st("log.gig", { money: money(pay), energy: PARTTIME_ENERGY }), "fee");
        this.endTurn();
    }

    private buttons(defs: ButtonDef[], band?: Band, title = st("act.title")): void {
        const outer = band ?? this.bands.action;
        let b = outer;
        if (outer.h >= ACTION_FRAMED_MIN) {
            const win = winFrame(this, outer.x + 2, outer.y, outer.w - 4, outer.h, title);
            for (const o of win.parts) this.keep(o);
            b = win.body;
        } else {
            this.keep(bevel(this, outer.x, outer.y, outer.w, outer.h));
        }

        const gap = 8;
        const live = defs.filter(d => d.label).length;
        const cols = Math.max(1, live);
        const rowHasSub = defs.some(d => d.sub) && b.h - PAD * 2 >= 40;
        const cw = (b.w - PAD * 2 - gap * (cols - 1)) / cols;
        const chh = b.h - PAD * 2;

        defs.forEach((d, i) => {
            if (!d.label) return;
            const x = b.x + PAD + i * (cw + gap);
            const y = b.y + PAD;
            const on = d.on !== null;
            const skin = skinOf(on, Boolean(d.primary));

            const faces = btnFace(this, x, y, cw, chh, skin);
            for (const g of faces) this.keep(g);

            const showSub = rowHasSub;
            const size = cw < 124 ? FS.sm : FS.md;
            const room = cw - 14;
            const label = this.text(x + cw / 2, y + chh / 2 - (showSub ? 13 : size / 2),
                d.label, size, skin.ink, 0.5);
            if (d.short && label.displayWidth > room) label.setText(d.short);
            if (label.displayWidth > room) {
                setSize(this, label, Math.max(MIN_FS, Math.floor(size * (room / label.displayWidth))));
            }
            const subT = showSub && d.sub
                ? this.textFit(x + cw / 2, y + chh / 2 + 7, d.sub, FS.xs, skin.sub, 0.5, room)
                : null;
            if (!on) return;
            const parts = subT ? [...faces, label, subT] : [...faces, label];
            const { zone, shade } = pressable(this, x, y, cw, chh, parts, d.on!);
            this.keep(shade);
            this.keep(zone);
        });
    }

    private drawCheckCue(body: Band, rowH: number): number {
        const right = body.x + body.w - 8;
        const cy = body.y + rowH / 2;

        const c = this.lastCheck;
        if (c) {
            const w = c.dice.length * (DIE + 3) - 3;
            let dx = right - w;
            for (const d of c.dice) {
                this.keep(die(this, dx, cy - DIE / 2, d));
                dx += DIE + 3;
            }
            return w + 8;
        }

        if (this.recommendedThisTurn) return 0;
        const client = this.client;
        if (!client) return 0;
        const need = needOf(client, this.buff().thesis !== null);
        const t = this.text(right, cy - FS.xs / 2, `${need}+ · ${oddsPct(need)}%`,
            FS.xs, S.faceDim, 1);
        return t.displayWidth + 8;
    }


    private stockRows(): StockRow[] {
        return this.engine.listed.map(s => {
            const last = s.history[s.history.length - 1];
            const prev = s.history[s.history.length - 2];
            return {
                stock: s,
                price: s.currentPrice,
                changePct: last && prev ? ((last.c - prev.c) / prev.c) * 100 : 0,
                shares: this.engine.positionOf(s.id).shares,
                pnlPct: this.engine.unrealizedPct(s.id),
                isNew: s.listedAt === this.engine.absTurn,
            };
        });
    }

    private rowOf(id: string): StockRow | null {
        return this.stockRows().find(r => r.stock.id === id) ?? null;
    }


    private recommend(id: string): void {
        if (this.recommendedThisTurn || this.orderBlock() !== "none") return;
        if (!this.client) return;
        const buff = this.buff();
        const thesis = buff.thesis;
        const c = this.client;

        const check = roll(needOf(c, thesis !== null), thesis !== null);
        this.lastCheck = check;
        this.pushLog(checkSay(check, c.name), check.ok ? "up" : "warn");

        if (!check.ok) {
            this.recommendedThisTurn = true;
            this.actedThisTurn = true;
            this.closeBoardAndRedraw();
            return;
        }

        if (thesis) {
            this.engine.player.energy = clampEnergy(
                this.engine.player.energy + ENERGY_PERSUADED, ENERGY_MAX);
            this.pushLog(st("log.persuaded", { n: ENERGY_PERSUADED }), "up");
        }

        const got = this.engine.entrust(entrustAmount(c, this.engine.player.energy, thesis !== null));
        if (got > 0) {
            this.pushLog(st("log.entrusted", { name: c.name, money: money(got) }), "up");
        }

        const before = this.engine.player.cash;
        const r = this.engine.buyHalf(id, buff);
        if (!r.ok) { this.pushLog(r.error, "warn"); this.closeBoardAndRedraw(); return; }

        this.engine.setFocus(id);
        this.recommendedThisTurn = true;
        this.actedThisTurn = true;
        this.traded = true;
        this.pending = { id, thesis, client: c, cost: before - this.engine.player.cash };
        if (thesis) {
            this.facts.thesisPlays += 1;
            this.pushLog(st("log.pitchedThesis", { name: c.name, qty: r.qty, thesis }), "buy");
        } else {
            this.pushLog(st("log.pitchedBlind", { name: c.name, qty: r.qty }), "buy");
        }
        if (r.fee > 0) this.pushLog(st("log.fee", { money: money(r.fee) }), "fee");
        this.closeBoardAndRedraw();
    }

    private sell(id: string): void {
        if (sellBlock({ shares: this.engine.positionOf(id).shares, traded: this.traded }) !== "none") {
            return;
        }
        const buff = this.buff();
        const s = this.engine.stockOf(id);
        const pnl = this.engine.unrealizedPct(id);
        const r = this.engine.sellAll(id, buff);
        if (!r.ok) { this.pushLog(r.error, "warn"); this.closeBoardAndRedraw(); return; }
        this.pushLog(st("log.cashedOut", { name: s?.name ?? st("stockFallback"), sign: pnl >= 0 ? "+" : "", pct: pnl.toFixed(1) }),
            pnl >= 0 ? "up" : "down");
        this.actedThisTurn = true;
        this.traded = true;
        if (this.pending?.id === id) this.pending = null;
        this.closeBoardAndRedraw();
    }

    private closeBoardAndRedraw(): void {
        this.redraw();
    }

    private undoTrades(): void {
        const m = this.mark;
        if (!m || !this.traded) return;

        this.engine.restoreTrades(m.trades);
        this.recommendedThisTurn = m.recommended;
        this.actedThisTurn = m.acted;
        this.pending = m.pending;
        this.facts = { ...m.facts };
        this.traded = false;
        this.lastCheck = null;
        this.entries.length = Math.min(this.entries.length, m.logLen);
        this.pushLog(st("log.undone"), "system");
        this.redraw();
    }

    private otherThesis(): string | null {
        if (!this.researched || this.researched === this.engine.focus) return null;
        return this.engine.stockOf(this.researched)?.name ?? null;
    }

    private researchBlock(): ResearchBlock {
        return researchBlock({
            researchedThis: this.researched === this.engine.focus,
            otherThesis: this.otherThesis(),
            recommended: this.recommendedThisTurn,
            traded: this.traded,
            energy: this.engine.player.energy,
            cost: RESEARCH_COST,
        });
    }

    private orderBlock(): OrderBlock {
        return recommendBlock({
            hasClient: this.client !== null,
            recommended: this.recommendedThisTurn,
            traded: this.traded,
            cash: this.engine.player.cash,
            incoming: this.client
                ? entrustAmount(this.client, this.engine.player.energy, this.buff().thesis !== null)
                : 0,
            equity: this.engine.equity,
            price: this.engine.priceOf(this.engine.focus),
        });
    }


    private beginTurn(): void {
        this.client = clientAt(this.memory.cycle, this.engine.chapter.id, this.engine.player.currentTurn, this.gone);
        this.recommendedThisTurn = false;
        this.actedThisTurn = false;
        this.traded = false;
        this.lastCheck = null;
        this.researched = null;
        this.read = this.engine.read(this.buff());
        this.mark = {
            trades: this.engine.markTrades(),
            recommended: false,
            acted: false,
            pending: null,
            facts: { ...this.facts },
            logLen: this.entries.length,
        };

        const fresh = this.engine.newlyListed;
        if (fresh) this.pushLog(st("log.listed", { name: fresh.name, blurb: fresh.blurb }), "system");
        this.redraw();
    }

    private endTurn(): void {
        if (!this.actedThisTurn) {
            this.facts.waitsThisChapter += 1;
            this.pushLog(st("log.idle"), "turn");
        }

        const buff = this.buff();
        const results = this.engine.tick(buff);

        const focus = results.find(r => r.id === this.engine.focus);
        if (focus?.news) this.pushLog(focus.news, focus.changePct >= 0 ? "up" : "down");
        if (focus) {
            this.pushLog(`${this.engine.focusStock.name} ${focus.changePct >= 0 ? "+" : ""}${focus.changePct.toFixed(1)}%`,
                focus.changePct >= 0 ? "up" : "down");
            if (focus.changePct < this.facts.worstTurnPct) this.facts.worstTurnPct = focus.changePct;
        }
        for (const id of this.engine.stoppedOut) {
            this.facts.stopHits += 1;
            this.pushLog(st("log.stopLoss", { name: this.engine.stockOf(id)?.name ?? "" }), "warn");
        }

        const live = this.engine.payLivingCost(LIVING_COST);
        if (live.short) {
            this.pushLog(st("log.shortfall", { money: money(SHORTFALL_DEBT) }), "warn");
        } else {
            this.pushLog(st("log.living", { money: money(live.paid) }), "fee");
        }

        this.settleEnergy(buff);
        this.pending = null;

        this.noteChronicle();
        this.engine.advanceTurn();

        if (this.engine.isOver) { this.finishChapter(); return; }
        this.beginTurn();
    }

    private noteChronicle(): void {
        const regime = this.engine.regimeNow;
        if (!regime) return;
        const next = noteTurn(this.memory.chronicle, this.engine.chapter.id,
            this.engine.player.currentTurn, regime);
        if (next === this.memory.chronicle) return;
        this.memory = { ...this.memory, chronicle: next };
        saveMemory(this.memory);
    }

    private recallNow(): Regime | null {
        return recallAt(this.memory.chronicle, this.engine.chapter.id,
            this.engine.player.currentTurn);
    }

    private settleEnergy(buff: TurnBuff): void {
        let energy = this.engine.player.energy;

        if (this.pending) {
            const { thesis, client, id, cost } = this.pending;
            const value = this.engine.positionOf(id).shares * this.engine.priceOf(id);
            const gained = value > cost;
            let d = energyDelta({ hadThesis: thesis !== null, gained, client });
            if (d < 0 && thesis !== null && buff.softenLoss) d = Math.round(d / 2);

            energy += d;
            const why = energyReason({ hadThesis: thesis !== null, gained, client });
            this.pushLog(st("log.settle", { name: client.name, why, sign: d >= 0 ? "+" : "", d }),
                d > 0 ? "up" : d < 0 ? "warn" : "turn");

            if (thesis !== null && !gained) this.facts.thesisLosses += 1;
            if (thesis === null && !gained) this.facts.blindLosses += 1;
            if (thesis === null && gained) this.facts.blindGains += 1;
            if (client.id === "kim") {
                this.facts.kimStreak = (thesis !== null && gained) ? this.facts.kimStreak + 1 : 0;
            }
        }

        if (!buff.noDecay) energy = decay(energy);
        this.engine.player.energy = clampEnergy(energy, ENERGY_MAX);

        if (this.engine.player.energy <= 15 && this.client && this.gone.length < CLIENTS.length - 1) {
            if (!this.gone.includes(this.client.id)) {
                this.gone.push(this.client.id);
                this.pushLog(st("log.withdrew", { name: this.client.name }), "warn");
            }
        }
    }



    private finishChapter(): void {
        this.facts.bestChapterEndEnergy = Math.max(this.facts.bestChapterEndEnergy, this.engine.player.energy);
        this.facts.mostHoldingsAtChapterEnd = Math.max(
            this.facts.mostHoldingsAtChapterEnd, Object.keys(this.engine.player.positions).length);
        if (this.engine.isRuined) this.facts.everRuined = true;

        const idx = CHAPTERS.indexOf(this.engine.chapter);
        const done = this.engine.chapter;
        const sum = this.engine.endChapter([]);

        this.memory = remember(this.memory, sum, idx);
        this.memory.career = recordChapter(this.memory.career, sum);
        this.memory.facts = { ...this.facts };
        saveMemory(this.memory);
        this.facts.waitsThisChapter = 0;

        const end = endReasonOf({
            debt: this.engine.player.debt,
            energy: this.engine.player.energy,
            ruined: this.engine.isRuined,
            finalChapterDone: this.engine.isFinalChapter,
        });
        if (end) return this.toPark(end);
        if (!this.engine.startNextChapter()) return this.toPark("debtRemains");

        this.go("home", cutOnChapterEnd(done, sum, money));
    }

    private toPark(reason: EndReason): void {
        this.ending = reason;
        this.memory.career = recordRun(this.memory.career, reason, this.facts, this.engine.player.debt);
        saveMemory(this.memory);
        this.go("park", cutToPark(this.engine.chapter, reason, this.ENDINGS[reason].title));
    }


    private get ENDINGS(): Record<EndReason, { title: string; lines: string[] }> {
        return {
            debtCleared: { title: st("end.debtCleared.title"), lines: [st("end.debtCleared.l1"), st("anywhere"), st("end.debtCleared.l3")] },
            debtRemains: { title: st("end.debtRemains.title"), lines: [st("end.debtRemains.l1"), st("end.debtRemains.l2"), st("end.debtRemains.l3")] },
            burnout: { title: st("end.burnout.title"), lines: [st("end.burnout.l1"), st("end.burnout.l2"), st("end.eyesClosed")] },
            ruined: { title: st("end.ruined.title"), lines: [st("end.ruined.l1"), st("end.ruined.l2"), st("end.eyesClosed")] },
        };
    }

    private drawPark(): void {
        const reason = this.ending ?? "debtRemains";
        const info = this.ENDINGS[reason];
        const won = breaksLoop(reason);
        this.drawBanner(st("park.banner", { year: this.engine.chapter.year, cycle: this.memory.cycle }));
        const bar = this.placeBar;
        const body = this.paper(st("park.title"));
        if (body.h <= 0) return;

        const rowsTop = this.crtRows(body, [
            [st("debtLeft"), this.engine.player.debt > 0 ? `−${money(this.engine.player.debt)}` : "0",
                this.engine.player.debt > 0 ? S.down : S.up],
            [st("park.gone"), this.gone.length
                ? this.gone.map(id => CLIENTS.find(c => c.id === id)?.name ?? id).join(" · ") : st("none"), S.down],
            [st("park.cards"), st("park.cardsKept", { n: this.memory.situations.length }), S.up],
        ]);

        const { side, top } = this.artFit(body, rowsTop, 0.56,
            FS.md + 20 + info.lines.length * (FS.xs + 6));
        this.placeArt(`park-${reason}`, body.x + (body.w - side) / 2, top, side,
            st("park.title"), won ? S.up : S.danger, info.title);

        let y = top + side + 10;
        if (y + FS.md + 12 <= rowsTop) {
            y += this.crtLine(body, y, info.title, FS.md, won ? S.up : S.danger);
        }

        for (const line of info.lines) {
            if (y + FS.xs > rowsTop - 4) break;
            this.textFit(body.x + body.w / 2, y, line, FS.xs, S.faceDim, 0.5, body.w - 16);
            y += FS.xs + 6;
        }

        this.buttons([
            won
                ? { label: st("park.endHere"), sub: st("park.repaidIn", { cycle: this.memory.cycle }), primary: true,
                    on: () => this.go("ending", cutEnded(this.memory.cycle)) }
                : { label: st("park.closeEyes"), sub: st("park.back"), primary: true,
                    on: () => this.goBack(reason) },
        ], bar);
    }

    private goBack(reason: EndReason): void {
        const cycle = this.memory.cycle;
        this.memory = regress({ ...this.memory, facts: this.facts }, reason);
        saveMemory(this.memory);
        this.newRun(cutRegress(cycle));
    }


    private pushLog(text: string, kind: LogKind): void {
        this.entries.push({ turn: this.engine?.player.currentTurn ?? 0, kind, text });
        if (this.entries.length > LOG_KEEP) this.entries.splice(0, this.entries.length - LOG_KEEP);
    }
}
