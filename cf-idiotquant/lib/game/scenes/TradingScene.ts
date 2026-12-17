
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
    /**
     * 이번 턴에 뭐라도 했는가 — 권했거나 거뒀거나.
     *
     * 「권했는가」와 따로 두는 이유: 거두기만 한 턴은 권한 것은 아니지만 **기다린 것도
     * 아니다.** 이 값이 `endTurn` 에서 기다림을 셀지를 가른다.
     */
    private actedThisTurn = false;
    /** 이번 턴에 권한 종목과 그때의 근거. 다음 턴에 이걸로 정산한다. */
    private pending: { id: string; thesis: string | null; client: Client; cost: number } | null = null;
    /**
     * 이번 턴에 **실제로 체결이 일어났는가.** 「무른다」가 이 값을 본다.
     *
     * `recommendedThisTurn` 과 따로 두는 이유: 고객이 고개를 저은 턴은 권한 것이지만
     * **아무것도 안 사졌다.** 그것까지 무를 수 있게 두면 거절을 무르고 다시 굴려
     * 받아 줄 때까지 되풀이할 수 있다 — 무름은 잘못 누른 것을 고치는 자리이지
     * 주사위를 다시 굴리는 자리가 아니다.
     */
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
        // **띠부터 나눈다.** `startCycle` 이 집으로 가는 전환을 세우면서 화면을 그리는데,
        // 그 전에 `measure()` 가 돌지 않으면 `this.bands` 가 없어 씬이 그 자리에서 죽는다.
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

    /**
     * 지금 격자를 재고 띠를 나눈다. 켤 때 한 번, 돌릴 때마다 한 번.
     *
     * ── 여기서 `designSize()` 를 부르면 안 된다 ─────────────────────
     * `designSize` 는 **호스트 칸의 CSS 픽셀**을 받는 함수이고, 그건 이미
     * `config.ts` 와 `PhaserGame.tsx` 가 불렀다. 씬이 보는 `this.scale.width` 는
     * 그 결과에 `k` 를 곱한 **캔버스 버퍼**다 — 그걸 다시 넣으면 격자를 두 번 유도해
     * 값이 틀어진다.
     *
     * ── 카메라를 k 배 확대한다 ─────────────────────────────────────
     * 버퍼는 기기 해상도(설계 × k)로 잡혀 있다. 카메라를 그만큼 확대해야 이 아래로는
     * 전부 설계 격자 좌표로 되돌아간다 — 그래야 치수를 한 벌만 들고 있으면 되고,
     * 배율이 1 이든 3 이든 배치가 같다. **이 줄이 없으면 DPR 3 폰에서 게임이
     * 좌상단 1/3 에만 그려진다.**
     */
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

        // 막은 **맨 마지막에.** z 순서로 위에 서야 아래 장소의 입력을 삼킨다.
        // 여기 있으므로 화면을 돌려도(=redraw) 막이 공짜로 다시 선다.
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

    /**
     * 요약 줄 — **검은 화면 안.** 창 바닥에 붙는다.
     *
     * 회차·맡은 돈·남은 빚 같은 것들이다. 값을 읽는 자리는 전부 CRT 안이라는 규칙이
     * 여기에도 걸린다 — 회색 면 위에 늘어놓으면 그 시절 화면이 아니라 표가 된다.
     *
     * @returns 이 블록의 윗변. 그 위로만 글이 설 수 있다.
     */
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

    /**
     * 그림 한 변과 그 윗변을 **한꺼번에** 정한다. 집·공원·시작·끝이 다 이걸 쓴다.
     *
     * 두 가지를 같이 막는 자리다.
     *
     * 1. 위에서부터 쌓으면 남는 여백이 전부 아래에 몰려, 긴 폰에서 그림과 글이 창 위쪽에
     *    붙고 그 아래가 통째로 빈 은색 판이 된다 — 실제로 시작 화면이 그랬다.
     * 2. 그렇다고 그림을 비율대로만 키우면 **글이 먼저 잘린다.** 내레이션과 설명은
     *    이 화면들의 존재 이유라 그림보다 뒤에 밀리면 안 된다.
     *
     * @param textH 그림 아래에 설 글의 높이. 그림은 이만큼을 남기고 남는 것만 쓴다.
     */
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


    /**
     * 화면 맨 위의 **배너** — 붉은 제목과 날짜, 그리고 그 아래 CRT 한 줄.
     *
     * 참고한 그 시절 화면이 이렇게 생겼다: 남색 띠에 붉은 픽셀 제목, 오른쪽에 날짜.
     * 이 게임에서는 거기에 「지금 몇 턴인가」가 붙는다 — 날짜가 곧 진행도니까.
     *
     * ── 왜 값이 검은 줄 안으로 들어갔나 ──────────────────────────
     * 예전에는 에너지 막대와 빚이 띠 위에 그냥 얹혀 있었다. 화면이 90년대 윈도우가 되면서
     * **값을 읽는 자리는 검은 화면 안**이라는 규칙이 섰고(`ui/win95.ts`), 이 둘이 화면에서
     * 제일 자주 읽는 값이라 제일 먼저 그 안으로 들어갔다. 남색 위에 형광 초록을 얹으면
     * 색은 예쁜데 그게 「모니터에 뜬 값」인지 「띠에 그린 그림」인지가 안 갈린다.
     *
     * @param stats 에너지와 빚을 같이 적을까. 시작·끝 화면은 판이 없어서 안 적는다.
     * @param onOpen 검은 줄을 누르면 무엇을 열까. **장부로 가는 유일한 길이다.**
     *   버튼 띠에 넷째 버튼을 세우지 않으려고 여기로 왔다 — 셋만 서도 칸이 118px 이고,
     *   무엇보다 이 줄이 이미 **돈을 읽는 자리**라 장부가 그 뒤에 있는 것이 자연스럽다.
     */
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
            // **「빚 3천만원」이라고 적으면 안 된다.** 빚은 1997년이 끝날 때 생긴다
            // (`chapters.ts` 의 `debtOnEnd`). 프롤로그 네 턴 동안 배너는 「빚 없음」이라고
            // 적혀 있는데 시작 화면이 「빚 3천만원」이라고 하면, 처음 켠 사람에게는
            // 화면 둘이 서로 다른 말을 하는 것으로 보인다.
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

        // 배너가 「IMF」를 말하므로 화면 한가운데의 큰 제목은 없앴다. 같은 세 글자가
        // 한 화면에 두 번 서는 것은 강조가 아니라 중복이다.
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

    /**
     * 끝. **빚을 다 갚았을 때만 여기에 온다.**
     *
     * 이 화면의 존재 이유는 하나다 — 루프에 끝이 있다는 것을 보여 주는 것. 「처음부터」를
     * 누르면 그때 비로소 새 판이고, 그것도 시작 화면으로 간다.
     */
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


    /**
     * 집. **장소가 곧 화면이라 두 칸 배치를 안 쓴다** — 가로에서도 전폭이다.
     *
     * 세로가 짧으면 블록이 겹친다. 그래서 고정 오프셋으로 쌓지 않고 **남는 세로를 재서
     * 들어가는 것만 그린다** — 요약 줄은 버튼 띠에서 위로 붙이고, 조건 줄은 그 위에
     * 자리가 남을 때만 선다. 내레이션은 마지막까지 지킨다(이 화면의 이유다).
     */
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

        // 내레이션 — 들어가는 줄만. **이 화면의 이유라 마지막까지 지킨다.**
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

    /**
     * 무슨 일이 있었나 — **고객 한 줄과 그 아래 1인칭 기록.**
     *
     * 고객이 여기로 온 이유: 「누가 앞에 앉았나」는 지나간 일이 아니라 지금의 상황이고,
     * 로그의 맨 윗줄로 읽는 것이 자연스럽다. 예전에는 회사 정보판 안에 들어 있어서
     * 손패와 같은 상자를 썼는데, 고객은 내가 만지는 것이 아니다.
     */
    private drawLog(): void {
        const b = this.bands.log;
        if (b.h <= 0) return;

        const win = this.frame(b, st("news"));
        const body = win.body;
        if (body.h <= 0) return;

        const c = this.client;
        const rowH = Math.min(CLIENT_ROW, body.h);
        this.rect(body.x + 4, body.y + 3, 3, rowH - 6, c ? C.bar : C.down, 1);

        // **얼굴.** 이 게임은 사람에게 설명하는 이야기인데, 그 사람이 여태 글자 두 줄이었다.
        // 그림이 없으면 아무것도 안 그리고 글자가 원래 자리에 선다 — 자리표시를 두지
        // 않는 이유는, 여기 빈 네모가 서면 「누가 앉았다」보다 「뭔가 빠졌다」로 읽혀서다.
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
            // **굴린 뒤에는 한마디 대신 결과를 적는다.** 「나 때문에 퇴직금을 잃었다」는
            // 여러 번 읽은 줄이고, 방금 굴린 주사위는 처음 보는 값이다.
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


    /**
     * 돈 셋이 어떻게 이어지는가. **화면 하나를 통째로 쓴다.**
     *
     * 여태 화면에 뜬 돈은 둘이었다 — 「주식 현황」 옆의 자산과 배너의 빚. 그런데 실제로
     * 도는 돈은 셋이고 주인이 각각 다르다(`core/ledger.ts`). 그리고 **셋을 잇는 화살표가
     * 화면에 한 번도 없었다**: 늘린 것에서 보수를 떼고, 그 보수가 빚을 깎고, 남은 빚에
     * 이자가 붙는다.
     *
     * 그래서 플레이 중에는 「지금 347만을 벌어 놨는데 빚이 얼마나 깎이지?」 를 알 수
     * 없었고, 답은 챕터가 끝나야 나왔다 — 에너지를 올릴 턴이 다 지난 뒤에.
     *
     * ── 왜 사무실이 아니라 여기인가 ──────────────────────────
     * 이 열세 줄을 사무실에 얹으면 화면이 무너진다. 사무실은 **이번 턴에 무엇을 할까**만
     * 말하는 자리고, 장부는 **여태 어떻게 됐나**를 말한다. 종목 목록이 화면 하나로 나간
     * 것과 같은 이유다.
     */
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
                    // **이 한 줄이 이 화면의 이유다.** 지금 끝나면 내 몫이 얼마인가.
                    // 막대가 「여태 받은」 옆에 서면서 이번 한 챕터의 무게가 보인다.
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
                        // **이 줄이 「지금 갚을 이유」다.** 이자는 챕터 끝에 남은 빚에만
                        // 붙으므로, 그 전에 넣은 돈은 이 숫자를 그만큼 깎는다. 금색인
                        // 것은 이 조각만이 **안 생기게 할 수 있는 것**이기 때문이다.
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

        // **갚는 자리는 장부 안이다.** 「지금 갚으면 이자가 얼마나 줄까」를 보고 있는 바로
        // 그 화면에서 누르지 않으면, 그 숫자를 다른 화면까지 들고 가야 한다.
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

    /**
     * 이번 챕터의 턴 띠 — **겪어서 아는 것.**
     *
     * 열두 칸이 한 줄로 선다. 초록은 올랐던 턴, 빨강은 떨어졌던 턴, 금색은 흐렸던 턴,
     * 검은 칸은 **아직 안 가 본 곳**이다. 지금 턴에는 흰 눈금이 선다.
     *
     * 이 한 줄이 이 게임에서 회귀가 헛돌지 않게 하는 자리다(`core/chronicle.ts`).
     * 떨어질 턴이 보이면 3 에너지를 안 쓰고 넘기고, 그 에너지가 보수율이 되고,
     * 보수가 빚을 깎는다.
     *
     * @returns 이 띠가 먹은 세로. 0 이면 아무것도 안 그렸다.
     */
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

    /**
     * 한 덩이의 막대들을 **이름과 값 사이의 빈자리에** 놓는다.
     *
     * ── 왜 줄을 새로 안 만드나 ─────────────────────────────────
     * 이 화면은 이미 세로가 모자라 줄을 버리고 있다(`drawLedgerBlocks`). 막대에 줄
     * 하나씩을 주면 열세 줄이 스물여섯이 되어 눕힌 폰에서는 **막대를 넣은 대가로 숫자가
     * 사라진다.** 그런데 이름과 값 사이는 여태 통째로 비어 있던 자리다 — 길이는 거기서
     * 온다. 세로 예산은 한 픽셀도 안 바뀐다.
     *
     * ── 트랙은 덩이가 나눠 쓴다. **이게 이 함수의 전부다.** ────
     * 처음에는 줄마다 제 이름과 제 값 사이를 재서 그렸다. 그랬더니 **둘 다 2,500만인
     * 「챕터 시작」과 「지금」의 막대 길이가 눈에 띄게 달랐다** — 이름이 네 글자와 두
     * 글자라 시작점이 다르고, 값의 폭도 달라 끝점이 달랐다. 길이가 값이 아니라 **글자
     * 수**를 그리고 있었던 것이다. 견주라고 넣은 것이 견줄 수 없게 만든다.
     *
     * 그래서 덩이 안에서 제일 긴 이름과 제일 넓은 값을 찾아 **트랙 하나**를 내고 모든
     * 막대가 거기서 시작해 거기서 끝난다. 그러면 길이는 오직 값이다.
     *
     * 자리를 좁히는 것은 **막대가 있는 줄뿐이다.** 「이번 챕터 +0 · +0.0%」처럼 막대가
     * 없는 줄의 긴 값까지 세면, 아무 막대도 안 쓰는 자리 때문에 모든 막대가 짧아진다.
     *
     * ── 안 그리는 두 경우 ─────────────────────────────────────
     * · 막대가 **하나뿐**이면 안 그린다. 견줄 짝이 없으면 그 막대는 언제나 꽉 찬 채로
     *   서서 아무것도 안 말한다 — 보수가 없는 챕터의 지갑이 그렇다.
     * · 남는 폭이 `MIN_LANE` 보다 좁으면 안 그린다. 8px 짜리 막대는 길이가 아니라
     *   점이고, 점은 견줄 수가 없다. **정보처럼 생겼지만 아무것도 안 알려 주는 것이
     *   이 화면에서 제일 나쁘다.**
     */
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

    /**
     * 세 덩이를 세로로 쌓는다. **안 들어가면 줄을 버린다** — 눌러 담지 않는다.
     *
     * 격자 세로는 398 까지 짧아질 수 있고 가로로 눕히면 창이 245px 밖에 안 된다. 열세
     * 줄을 그 안에 억지로 넣으면 줄 높이가 12px 이 되어 아무것도 안 읽힌다. 그래서
     * **덜 중요한 줄부터 버린다**(`keep` 이 false 인 것). 그것도 모자라면 뒤에서부터
     * 버린다 — 어차피 안 그려지는 줄이라면 자리라도 어긋나지 않는 편이 낫다.
     */
    private drawLedgerBlocks(
        body: Band, blocks: LedgerBlock[], headH = 0, drawHead?: (y: number) => void,
    ): void {
        // 치수와 셈은 `ui/theme.ts` 가 낸다 — 사이(gap)의 개수를 한 번 잘못 세어
        // 마지막 덩이가 버튼 띠 밑으로 밀린 적이 있고, 스크린샷으로는 그때그때만
        // 잡히는 고장이라 값으로 빼서 테스트가 붙잡게 했다(`stackPlan`).
        const { ROW, HEAD, INNER } = STACK;

        // 버리는 순서와 그 이유는 `fitRows` 가 안다(`ui/theme.ts`). **여기 다시 적지 말 것** —
        // 그 셈이 이 파일 안에 닫혀 있던 동안 눕힌 화면에서 장부가 얼어붙었고,
        // 캔버스라 프레임이 멈춰도 화면은 마지막 그림 그대로라 눈으로는 티도 안 났다.
        const room = body.h - 4;
        const kept = fitRows(blocks.map(b => b.rows.map(r => r[3])), headH, room);
        blocks.forEach((b, i) => {
            const all = b.rows;
            b.rows = kept[i]!.map(j => all[j]!);
        });

        // **다 버린 덩이는 여기서 빠진다.** 머리도 검은 화면도 안 그리므로 자리 계산에
        // 남아 있으면 안 된다 — 남겨 두면 사이(gap)와 가운데 맞춤이 안 보이는 덩이 몫까지
        // 세어, 보이는 것들이 위로 쏠리고 아래가 텅 빈다.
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
        // **겪어서 아는 턴은 알아볼 값어치가 없을 수 있다.** 떨어졌던 턴인 걸 아는데
        // 3 에너지를 쓰는 것은 낭비고, 그 낭비를 줄이는 것이 회귀의 유일한 보상이다
        // (`core/chronicle.ts`). 그래서 기억이 「아니다」라고 말하면 알아보기는
        // **할 일에서 빠지고** 「하루를 넘긴다」가 밝아진다.
        //
        // 막지는 않는다 — 뉴스는 시드가 굴리므로 기억이 다 맞지는 않고, 무엇보다
        // 아는 것을 이유로 버튼을 잠그면 「내가 정한다」가 없어진다.
        const memoSaysSkip = this.researched !== focus && !worthResearching(this.recallNow());

        // **무름은 「남은 일」이 아니라 고치는 자리다.** 그것 때문에 「하루를 넘긴다」를
        // 안 밝히면, 사고 난 뒤에 다음 걸음이 화면에서 사라진다.
        const nothingLeft = (!canStillResearch || memoSaysSkip) && !worthBuying;

        // **버튼 둘, 무를 것이 있으면 셋.**
        //
        // 「무른다」가 여기 있는 이유: 무름은 한 턴을 통째로 되돌리는 **턴 단위 행동**이라
        // 종목 하나의 물건이 아니다. 그리고 **한 턴에 체결이 하나뿐이 되면서 이 버튼이
        // 바꾸는 유일한 길이 됐다** — 권했는데 팔았어야 했다면, 되돌리는 자리가 여기다.
        // 종목 판의 두 칸은 각각 「무르면 …」이라고 적어 이리로 보낸다.
        //
        // 셋이 서면 칸이 118px 로 줄어 부제가 눌린다. 그래서 부제를 짧게 둔다 — 고른
        // 종목의 이름은 바로 위 창 제목이 이미 말하고 있어서 여기서 뺐다.
        const acts: ButtonDef[] = [
            {
                label: st("act.pick"), short: st("act.pickShort"), sub: "", primary: false,
                on: () => { this.place = "market"; this.redraw(); },
            },
        ];
        if (this.traded) {
            acts.push({ label: st("act.undo"), sub: st("act.toMorning"), primary: false, on: () => this.undoTrades() });
        }
        // **알바와 무름은 한 화면에 같이 설 수 없다.** 무를 것이 있다는 건 이미 권했다는
        // 뜻이고, 하루는 하나뿐이라 권한 날에 하루를 팔 수는 없다. 그래서 버튼은
        // 어느 쪽이든 셋을 넘지 않는다 — 넷이 서면 칸이 좁아져 부제가 눌린다.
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

    /**
     * 버튼 띠 — **이 띠도 창이다.**
     *
     * ── 왜 제목을 다나 ─────────────────────────────────────
     * 화면의 다른 판은 전부 제 이름을 달고 있다(「뉴스」·「주식 현황」·「장부」·「집」).
     * 그런데 버튼만 **이름 없는 회색 판**이었다. 그래서 이 자리가 무엇을 하는 곳인지
     * 화면이 한 번도 말하지 않았다 — 다른 판은 「무엇을 보는 곳」이고 여기만
     * 「무엇을 하는 곳」인데, 그 차이가 생김새에 안 나타나 있었다.
     *
     * 제목 표시줄이 서면 그 차이가 한눈에 보인다. 그 시절 대화상자가 실제로 그랬다 —
     * 아래쪽 버튼 줄도 창의 일부였지 허공에 뜬 단추가 아니었다.
     *
     * **자리가 모자라면 제목을 접는다.** 짧은 격자(398)에서는 껍데기 29px 이 버튼을
     * 15px 로 눌러 버린다 — 그때는 이름보다 누를 수 있는 것이 먼저다.
     *
     * @param band 어느 띠에 세울까. 안 주면 회사 화면의 버튼 띠.
     *   **집·공원은 두 칸 배치를 안 쓴다** — 장소가 곧 화면이라 가로에서도 전폭이다.
     * @param title 이 띠가 무엇을 하는 곳인가. 기본은 「할 일」 — 어느 화면에서든
     *   이 자리의 뜻은 같으므로, 화면마다 다른 이름을 붙이면 같은 것이 달라 보인다.
     */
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

    /**
     * 고객 줄 오른쪽 끝 — **굴리기 전에는 승산, 굴린 뒤에는 주사위.**
     *
     * ── 왜 승산을 미리 보여 주나 ───────────────────────────
     * 주사위를 굴리게 하면서 승산을 숨기면 그건 도박이지 결정이 아니다. 이 게임은
     * 근거를 대는 쪽이 이기는 게임이고, 그러려면 **근거가 승산을 얼마나 바꾸는지가
     * 누르기 전에** 보여야 한다. 알아보고 나면 이 숫자가 눈앞에서 올라간다 —
     * 「알아본다」가 무엇을 해 주는지를 화면이 처음으로 직접 말하는 자리다.
     *
     * ── 왜 굴린 뒤에는 눈을 그리나 ─────────────────────────
     * 숫자만 적어도 규칙은 돌아간다. 그런데 **굴렸다는 사실이 화면에 없으면 실패가
     * 그냥 「안 됐다」로 읽힌다** — 무엇이 정했는지 모르니 억울하기만 하고, 다음에
     * 무엇을 바꿔야 할지가 안 남는다.
     *
     * @returns 이 칸이 오른쪽에서 먹은 폭. 이름과 한마디가 그만큼 좁게 쓴다.
     */
    private drawCheckCue(body: Band, rowH: number): number {
        const right = body.x + body.w - 8;
        const cy = body.y + rowH / 2;

        const c = this.lastCheck;
        if (c) {
            // 굴린 눈 그대로. 왼쪽부터 순서대로 놓는다.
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

    /* ── 권한다 · 거둔다 · 기다린다 ───────────────────── */

    /**
     * 권한다. **한 턴에 한 번뿐이다** — 고객이 한 명이니까.
     *
     * ── 여기서 주사위를 굴린다 ─────────────────────────────
     * 굴리는 것은 **설득**이지 시장이 아니다(`core/check.ts`). 통하면 그 자리에서
     * 돈을 맡기고 체결이 일어나고, 그 돈이 오르는지 내리는지는 다음 턴에 시장이 정한다.
     *
     * 문턱은 사람마다 다르고 **근거가 그것을 내린다.** 어머니는 안 움직이고(5+/5+)
     * 박 대리는 통째로 움직인다(6+/12) — 근거를 대는 일이 누구에게 먹히는지가
     * 그 한 칸에 들어 있다.
     *
     * 실패해도 **권하려 한 턴**이다. 기다린 것으로 세지 않는다.
     */
    private recommend(id: string): void {
        // **막힌 이유가 있으면 여기까지 오지 않는다.** 화면이 이미 버튼을 잠그고 그
        // 이유를 적어 두었으므로(`orderBlock`), 이 줄은 두 번째 자물쇠다.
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

    /**
     * **거둔다.** 한 턴에 체결은 한 번이므로 오늘 이미 체결이 있었으면 안 선다.
     *
     * `recommend` 와 같은 규약이다 — 화면이 이미 칸을 잠그고 이유를 적어 두었고
     * (`sellBlock`), 이 줄은 두 번째 자물쇠다. **막는 것은 화면이 아니라 규칙이다.**
     */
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
        // 권한 종목을 그 턴에 도로 팔면 정산은 그 결과로 한다.
        if (this.pending?.id === id) this.pending = null;
        this.closeBoardAndRedraw();
    }

    private closeBoardAndRedraw(): void {
        this.redraw();
    }

    /**
     * **방금 한 체결을 되돌린다.** 턴이 열린 자리로 돌아간다.
     *
     * 주가는 `endTurn` 에서만 움직이므로, 턴이 넘어가기 전이라면 되돌리는 데 값이
     * 없다 — 되돌리고 다시 사면 값도 수수료도 똑같다. 그래서 무름으로 이득을 볼 수
     * 없고, 오직 잘못 누른 것을 고치는 데만 쓰인다.
     *
     * **알아본 것은 안 되돌린다.** 에너지를 써서 안 것을 도로 모르게 만들 수는 없고,
     * 그걸 허용하면 알아보고 → 마음에 안 들면 무르고 → 다른 걸 알아보는 것이 공짜가 된다.
     *
     * 로그도 턴이 열린 자리로 잘라 낸다. 무른 것은 일어나지 않은 일이라 기록에 남을
     * 이유가 없다 — 대신 **무른 사실 한 줄**은 남는다. 그것은 실제로 일어난 일이다.
     */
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
