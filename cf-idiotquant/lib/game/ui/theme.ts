
import type Phaser from "phaser";
import { formatKrw } from "@/i18n/money";
import { gameLocale } from "../i18n";

export const W = 390;

export const H = 844;

const clamp = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)));

const LANDSCAPE_RATIO = 1.5;

const TWO_COL_MIN_W = 560;

const STACK_MIN = 398;

const STRIP_H = 52;
const STRIP_MIN = 40;
const LOG_MIN = 40;
export const CLIENT_ROW = 40;
const LOG_MAX = 156;
/**
 * 고른 종목 판의 바닥값 — **창 껍데기 + 판이 반드시 세우는 넷.**
 *
 * 29(껍데기 — `WIN_CHROME`) + 155(`StockSheet.SHEET_MIN`: 머리·판정·알아본다·체결)。
 *
 * **목록이 여기서 빠졌다.** 예전에는 이 띠가 목록과 판을 나눠 썼는데, 폰에서는 판이
 * 세로의 절반을 먹어 목록에 두세 줄밖에 안 남았다 — 아홉 종목을 견줄 수가 없었다.
 * 목록은 화면 하나를 통째로 쓰는 자리로 나갔다(`components/StockList.ts`).
 */
const MARKET_MIN = 190;

export const TITLE_H = 20;
export const WIN_CHROME = 2 + 1 + TITLE_H + 2 + 2 + 2;

export function isStacked(w: number, h: number): boolean {
    return !(w >= TWO_COL_MIN_W && w / h >= LANDSCAPE_RATIO);
}

const ACTION_ONE_ROW = 64;

/**
 * 버튼 띠에 **제목 표시줄까지 세우려면** 이만큼은 돼야 한다.
 *
 * 이 띠도 창이다 — 다른 판이 전부 「뉴스」·「주식 현황」·「장부」라고 제 이름을 달고
 * 있는데 버튼만 이름 없는 회색 판이면, 그 자리가 무엇을 하는 곳인지 화면이 말하지
 * 않는다. 그래서 여기에도 「할 일」이라는 이름을 단다.
 *
 * 값은 창 껍데기(29) + 위아래 여백(20) + 손가락이 누를 수 있는 버튼(44)이다. 44 는
 * 48 보다 작지만 아직 엄지로 눌리는 크기다 — 짧은 격자에서 이 몇 픽셀 때문에 제목이
 * 통째로 사라지는 것보다 낫다. **여기에 못 미치면 제목을 접고 옛 모습 그대로 간다.**
 */
export const ACTION_FRAMED_MIN = WIN_CHROME + 20 + 44;

export interface DesignSize {
    width: number;
    height: number;
    portrait: boolean;
}

export function designSize(hostW: number, hostH: number): DesignSize {
    if (!(hostW > 0) || !(hostH > 0)) return { width: W, height: H, portrait: true };

    const stackedH = (W * hostH) / hostW;

    if (stackedH >= STACK_MIN && isStacked(W, stackedH)) {
        return { width: W, height: Math.round(stackedH), portrait: true };
    }

    const height = clamp(hostH, 300, 560);
    const width = Math.round((height * hostW) / hostH);
    return { width, height, portrait: isStacked(width, height) };
}


/**
 * 설계 격자 1 칸을 물리 픽셀 몇 개로 그릴까.
 *
 * 지금까지는 캔버스 버퍼가 설계 격자 크기(390) 그대로였다. DPR 3 폰에서는 그 390px 짜리
 * 그림이 1170 물리 픽셀로 **늘려진다** — 브라우저가 사이를 보간하니 글자 획이 뭉개지고
 * 선이 번진다. 게임 화면이 뿌옇던 이유가 이것이다.
 *
 * 고치는 길은 하나다: 버퍼를 기기 해상도로 잡고, 카메라를 그만큼 확대해 **좌표는 설계
 * 격자 그대로** 두는 것. 그러면 이 파일 아래의 치수도, 씬의 `b.x`·`b.w` 도 안 바뀐다.
 *
 * 상한이 3인 이유: 그 위는 눈으로 안 갈리는데 채우는 픽셀만 제곱으로 는다(DPR 4 면
 * 16배다). 하한이 1인 이유: 0.75 같은 값을 그대로 받으면 버퍼가 설계보다 작아진다.
 */
const MAX_PX = 3;

export function pixelScale(dpr: number): number {
    return Math.min(MAX_PX, Math.max(1, dpr || 1));
}

/**
 * 이 게임이 실제로 그리는 배율. `config.ts` 가 켤 때 한 번 재서 registry 에 넣어 둔다.
 *
 * 매번 `devicePixelRatio` 를 다시 읽지 않는 이유: 창을 다른 모니터로 끌면 그 값이 바뀌는데,
 * 그러면 이미 만들어 둔 글자와 새로 만드는 글자의 배율이 어긋난다.
 */
export function pxOf(scene: Phaser.Scene): number {
    return (scene.game.registry.get("pixelScale") as number) || 1;
}

type TextStyle = Phaser.Types.GameObjects.Text.TextStyle;

function upscale(style: TextStyle, k: number): TextStyle {
    const out: TextStyle = { ...style };
    if (typeof style.fontSize === "string") out.fontSize = `${parseFloat(style.fontSize) * k}px`;
    else if (typeof style.fontSize === "number") out.fontSize = style.fontSize * k;
    if (style.wordWrap?.width) out.wordWrap = { ...style.wordWrap, width: style.wordWrap.width * k };
    if (style.lineSpacing) out.lineSpacing = style.lineSpacing * k;
    if (style.fixedWidth) out.fixedWidth = style.fixedWidth * k;
    if (style.fixedHeight) out.fixedHeight = style.fixedHeight * k;
    return out;
}

/**
 * 글자를 **물리 픽셀 해상도로** 만든다. 캔버스에 글자를 얹는 자리는 전부 이 함수를 쓴다.
 *
 * Graphics 는 벡터라 카메라를 확대하면 저절로 선명해지지만, Text 는 글자를 텍스처에 한 번
 * 구워서 붙이는 것이라 구울 때의 크기가 곧 화질이다. 12px 로 구운 것을 3배로 늘리면
 * 12px 짜리 선명함밖에 안 나온다.
 *
 * 그래서 **36px 로 굽고 1/3 로 줄여 붙인다.** 화면에 차지하는 크기는
 * `36 × (1/3) × 확대 3 = 36 물리 픽셀` 로 같은데, 텍스처에는 36px 만큼의 획이 들어 있다.
 *
 * Phaser 3 의 `TextStyle.resolution` 이 하던 일인데, Phaser 4 는 그 필드를 안 받는다.
 *
 * 주의: 줄인 뒤에는 `text.height` 가 텍스처의 높이(배율이 곱해진 값)라, 다음 줄의 자리를
 * 잡을 때는 `displayHeight` 를 봐야 한다.
 */
export function mkText(
    scene: Phaser.Scene, x: number, y: number, text: string, style: TextStyle,
): Phaser.GameObjects.Text {
    const k = pxOf(scene);
    if (k === 1) return scene.add.text(x, y, text, style);
    return scene.add.text(x, y, text, upscale(style, k)).setScale(1 / k);
}

export interface Band { x: number; y: number; w: number; h: number }

/**
 * 회사 화면의 자리 넷. **여덟이었다가 넷이 됐다.**
 *
 * 예전에는 여기에 `place`(장소 정사각) · `chips`(종목 칩 줄) · `chart` 가 더 있었다.
 * 세로 격자에 판이 여덟 개가 서고 저마다 테두리를 가져서, 화면을 보면 **무엇이
 * 중요한지가 없었다** — 전부 같은 무게의 상자였다. 셋을 뺀 이유는 각각 이렇다.
 *
 *   장소 정사각  100px 짜리 그림은 무엇인지 안 보였다. 시세판 여는 길은 버튼에 있다.
 *   종목 칩 줄   다섯 칸인데 종목은 아홉이라 늘 빈 칸이 남았고, 전체 목록은 시세판에 있다.
 *   차트         **시세판 안으로 옮겼다.** 종목을 고를 때 보는 것이지, 늘 떠 있을 것이 아니다.
 *
 * 남은 넷은 각각 한 가지만 말한다. 그리고 화면이 90년대 윈도우가 되면서 **가운데 둘은
 * 창이 됐다** — 제목 표시줄이 그 창이 무엇을 말하는지를 적는다.
 *
 *   strip   배너            언제이고 내가 어떤가 — 「IMF」 · 연·반기·턴 · 에너지 · 빚
 *   log     창 「뉴스」      무슨 일이 있었나 — 고객 한 줄 + 1인칭 기록
 *   market  창 「주식 현황」  **무엇을 고를까** — 종목 목록 + 고른 종목 판
 *   action  버튼            무엇을 할까 — 「하루를 넘긴다」
 *
 * 창이 둘뿐인 것은 셈이 아니라 규칙이다. 참고한 그 시절 화면에는 창이 예닐곱씩 떠
 * 있었지만, 그건 사람이 스스로 연 창이다. 이 게임은 화면이 창을 대신 세우므로 **세우는
 * 쪽이 개수를 책임진다** — 판 여덟이 화면을 망가뜨린 것이 그리 오래되지 않았다.
 *
 * `market` 이 화면의 **본체**다. 예전에는 종목 목록이 「시세판」이라는 별도 화면에
 * 있었고 회사 화면에는 손패가 있었다. 그래서 종목을 고르려면 버튼을 눌러 화면을
 * 옮기고 → 줄을 눌러 판을 열고 → 다시 눌러 체결하는 세 단계였고, **애초에 종목을
 * 골라야 하는지조차 화면에 안 적혀 있었다.** 목록이 늘 떠 있으면 그 질문이 사라진다.
 */
export interface Bands {
    portrait: boolean;
    strip: Band;
    log: Band;
    market: Band;
    action: Band;
}

/* ── 넷을 어떻게 나누는가 ──────────────────────────────────────────
   격자 세로는 기기 비율에서 오므로 `STACK_MIN`(398) 까지 짧아질 수 있다. 그래서
   **양보하는 순서**를 정해 둔다. 뒤로 갈수록 먼저 줄어든다:

     버튼 · 종목 목록   안 줄인다 — 없으면 판이 안 굴러간다
     챕터 띠            40 → 28. 에너지와 빚은 늘 보여야 하니 조금만
     로그               74 → 120 사이. 남는 것은 목록이 가져간다

   판이 넷뿐이라 예전처럼 무엇을 통째로 버릴 일이 없다 — 칩 줄을 0 으로 만들고 씬이
   그 사실을 다시 확인하던 분기(`chips.h <= 0`)도 같이 사라졌다. */

export function bandsOf(w: number, h: number): Bands {
    if (isStacked(w, h)) return stackedBands(w, h);
    return splitBands(w, h);
}

function stackedBands(w: number, h: number): Bands {
    // **채우는 순서 = 중요한 순서.** 없으면 판이 안 굴러가는 것부터 제 몫을 가져가고,
    // 남는 만큼만 로그가 자란다. 그래서 격자가 아무리 짧아도 음수가 안 나온다.
    let left = Math.max(0, h);
    const take = (want: number): number => {
        const got = Math.min(Math.max(0, want), left);
        left -= got;
        return got;
    };

    // 0.11 → 0.14. 제목 표시줄이 먹는 29px 만큼 띠를 키운다 — 안 키우면 폰에서
    // 버튼이 43px 로 눌려 제목을 단 대가를 손가락이 치른다.
    //
    // **0.13 이 아니라 0.14 인 이유**: 격자 세로 700(360×646 같은 옛 안드로이드)에서
    // 0.13 은 91px 을 내는데 제목이 서려면 93 이 필요하다. 두 픽셀 때문에 흔한 폰 한
    // 무리가 통째로 이름 없는 회색 판으로 떨어졌다. `test/game-layout.test.ts` 가 이
    // 경계를 붙잡는다.
    const action = take(clamp(h * 0.14, ACTION_ONE_ROW, 112));
    let market = take(MARKET_MIN);
    let strip = take(STRIP_MIN);
    let log = take(LOG_MIN + CLIENT_ROW);
    strip += take(STRIP_H - STRIP_MIN);

    log += take(LOG_MAX - (LOG_MIN + CLIENT_ROW));
    market += take(left);

    let y = 0;
    const strip_ = { x: 0, y, w, h: strip }; y += strip;
    const log_ = { x: 0, y, w, h: log }; y += log;
    const market_ = { x: 0, y, w, h: market }; y += market;
    const action_ = { x: 0, y, w, h: Math.max(0, h - y) };

    return { portrait: true, strip: strip_, log: log_, market: market_, action: action_ };
}

function splitBands(w: number, h: number): Bands {
    const left = Math.round(w * 0.58);
    const right = w - left;
    const strip = clamp(h * 0.14, STRIP_MIN, STRIP_H);
    const action = clamp(h * 0.28, ACTION_ONE_ROW, 108);

    return {
        portrait: false,
        strip: { x: 0, y: 0, w, h: strip },
        market: { x: 0, y: strip, w: left, h: h - strip },
        log: { x: left, y: strip, w: right, h: h - strip - action },
        action: { x: left, y: h - action, w: right, h: action },
    };
}

export const PAD = 10;


export const C = {
    bg: 0x5a6068,
    panel: 0xc3c7cb,
    panelHi: 0xd6dade,
    panelLo: 0x9a9ea3,
    lit: 0xffffff,
    line: 0x6d7276,
    edge: 0x3b3f42,
    bar: 0x0a246a,
    barLit: 0x2b6fd0,
    banner: 0x101a44,
    screen: 0x06090a,
    grid: 0x1a2a24,
    up: 0x3cff8e,     // 양봉 — 형광 초록
    down: 0xff5a5a,   // 음봉 — 형광 빨강
    ink: 0xd6e6dd,    // **검은 화면 위** 글자
    inkDim: 0x7d8f88,
    gold: 0xffd24a,
    neon: 0x3cff8e,
    danger: 0xff5ec8,
    steel: 0x5fd8ff,
} as const;

export const S = {
    bg: "#5a6068",
    panel: "#c3c7cb",
    line: "#6d7276",
    up: "#3cff8e",
    down: "#ff5a5a",
    ink: "#d6e6dd",
    inkDim: "#7d8f88",
    faceInk: "#101418",
    faceDim: "#4a5056",
    barInk: "#ffffff",
    title: "#ff5a3c",
    gold: "#ffd24a",
    neon: "#3cff8e",
    danger: "#ff5ec8",
    steel: "#5fd8ff",
} as const;

export const LOG = {
    turn: { ink: S.inkDim, chip: C.line },
    buy: { ink: S.up, chip: C.up },
    sell: { ink: S.down, chip: C.down },
    cash: { ink: S.ink, chip: C.ink },
    fee: { ink: S.gold, chip: C.gold },
    card: { ink: S.neon, chip: C.neon },
    relic: { ink: S.gold, chip: C.gold },
    up: { ink: S.up, chip: C.up },
    down: { ink: S.down, chip: C.down },
    system: { ink: S.steel, chip: C.steel },
    warn: { ink: S.danger, chip: C.danger },
} as const;

export type LogKind = keyof typeof LOG;

export const BTN = {
    primary: { face: C.panelHi, ink: S.faceInk, sub: "#3d4348", ring: true, sunken: false },
    normal: { face: C.panel, ink: S.faceInk, sub: S.faceDim, ring: false, sunken: false },
    off: { face: C.panelLo, ink: "#7d8288", sub: "#8b9096", ring: false, sunken: true },
} as const;

export type BtnSkin = typeof BTN[keyof typeof BTN];

export const FONT = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

/**
 * 실제로 그릴 글꼴.
 *
 * next/font 가 만든 패밀리 이름은 빌드마다 바뀌는 해시라 여기 손으로 적을 수 없다.
 * React 껍데기(PhaserGame.tsx)가 DOM 에서 읽어 registry 에 넣어 둔 값을 쓰고, 그게
 * 없으면 위의 시스템 고정폭으로 떨어진다 — 글꼴 하나 때문에 판이 안 켜지면 안 된다.
 */
export function fontOf(scene: Phaser.Scene): string {
    return (scene.game.registry.get("fontFamily") as string) || FONT;
}

export const FS = { xs: 12, sm: 14, md: 16, lg: 21, xl: 29, xxl: 42 } as const;

const cellOf = (ch: string) => (ch.charCodeAt(0) > 0x1100 ? 2 : 1);

export function cells(s: string): number {
    let n = 0;
    for (const ch of s) n += cellOf(ch);
    return n;
}

/**
 * `room` 칸에 맞춰 **여러 줄로 접는다.** 자르지 않는다 — 부르는 쪽이 줄을 여럿 그린다.
 *
 * ── 왜 자르는 것을 그만뒀나 ──────────────────────────────────
 * 로그는 한 줄이 칸을 넘으면 끝을 「…」로 잘랐다. 「한 줄은 한 줄이어야 줄 수를 셀 수
 * 있고, 그래야 되감기가 줄 단위로 잡힌다」는 이유였는데, **잘린 쪽이 대개 값이었다** —
 * 「현대전자에게 240주를 권했다. 근거는 「반도체…」 처럼, 무엇을 근거로 권했는지가
 * 통째로 사라진다. 로그는 그것을 보라고 있는 자리다.
 *
 * 접어도 줄 수는 여전히 셀 수 있다. 세는 단위가 **기록 하나에서 줄 하나로** 바뀔 뿐이다.
 *
 * 낱말 경계에서 끊는다. 낱말 하나가 한 줄보다 길면(긴 종목명·자릿수 많은 금액) 거기서
 * 끊는다 — 안 그러면 그 줄만 칸을 넘는다.
 */
export function wrapCells(s: string, room: number): string[] {
    if (room < 2) return [s];
    const out: string[] = [];
    let line = "";
    const flush = () => { if (line !== "") { out.push(line.trimEnd()); line = ""; } };

    const words = s.split(" ");
    for (let i = 0; i < words.length; i++) {
        let w = i === words.length - 1 ? words[i] : `${words[i]} `;
        if (cells(line) + cells(w) > room) flush();
        while (cells(w) > room) {
            let used = 0;
            let n = 0;
            for (const ch of w) {
                if (used + cellOf(ch) > room) break;
                used += cellOf(ch);
                n += ch.length;
            }
            out.push(w.slice(0, n));
            w = w.slice(n);
        }
        line += w;
    }
    flush();
    return out.length > 0 ? out : [""];
}

export function pct(v: number): string {
    return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
}

const SCALES = [
    { at: 10_000_000_000_000_000, name: "경" }, // i18n-ignore — 한국어 표기 전용, 다른 언어는 formatKrw
    { at: 1_000_000_000_000, name: "조" }, // i18n-ignore
    { at: 100_000_000, name: "억" }, // i18n-ignore
    { at: 10_000, name: "만" }, // i18n-ignore
] as const;

export function money(v: number): string {
    const locale = gameLocale();
    if (locale !== "ko") return formatKrw(v, locale);
    const n = Math.round(v);
    const neg = n < 0 ? "-" : "";
    const a = Math.abs(n);

    const i = SCALES.findIndex(s => a >= s.at);
    if (i < 0) return `${neg}${a.toLocaleString()}`;

    const top = SCALES[i]!;
    const next = SCALES[i + 1];
    const head = Math.floor(a / top.at);
    const rest = next ? Math.floor((a % top.at) / next.at) : 0;
    return `${neg}${head.toLocaleString()}${top.name}${rest ? ` ${rest.toLocaleString()}${next!.name}` : ""}`;
}

export function price(v: number): string {
    return Math.round(v).toLocaleString();
}

export function tone(v: number): string {
    return v > 0 ? S.up : v < 0 ? S.down : S.inkDim;
}


const PRESS_SHADE = 0.32;
const PRESS_DROP = 2;

export interface Pressable {
    zone: Phaser.GameObjects.Zone;
    shade: Phaser.GameObjects.Graphics;
}

/**
 * 누를 수 있는 자리에 **눌린 표시**를 붙인다.
 *
 * 이 게임은 캔버스라 브라우저가 해 주는 것이 하나도 없다 — `:active` 도 hover 도 없다.
 * 그래서 눌렀는지 안 눌렸는지가 화면에 전혀 안 나타났고, 반응이 없으면 사람은 두 번
 * 누른다. 눌린 동안 **그늘을 덮고 2px 내린다.**
 *
 * 손을 뗄 때가 아니라 **누를 때** 표시가 나야 한다. 그래서 `pointerdown` 에서 켜고,
 * 뗄 때(`pointerup`) 실행한다. 누른 채로 밖으로 빠져나가면 **실행하지 않고 되돌린다** —
 * 잘못 눌렀을 때 빠져나가 취소하는 것은 사람이 기대하는 동작이다.
 *
 * @param move 눌릴 때 같이 내려갈 것들(얼굴·글자). 비우면 그늘만 덮는다 —
 *   칩이나 그림처럼 넓은 면은 내리면 오히려 어색하다.
 * @param canTap 실행 직전에 한 번 더 묻는다. 시세판은 이걸로 "끌었으면 누른 것이
 *   아니다" 를 판정한다.
 */
export function pressable(
    scene: Phaser.Scene,
    x: number, y: number, w: number, h: number,
    move: Phaser.GameObjects.GameObject[],
    onTap: () => void,
    canTap: () => boolean = () => true,
): Pressable {
    const shade = scene.add.graphics();
    shade.fillStyle(0x000000, PRESS_SHADE).fillRect(x, y, w, h);
    shade.setVisible(false);

    let down = false;
    const shift = (dy: number) => {
        for (const o of move) (o as unknown as { y: number }).y += dy;
        shade.y += dy;
    };
    const press = () => {
        if (down) return;
        down = true;
        shade.setVisible(true);
        shift(PRESS_DROP);
    };
    const release = (fire: boolean) => {
        if (!down) return;
        down = false;
        shade.setVisible(false);
        shift(-PRESS_DROP);
        if (fire && canTap()) onTap();
    };

    const zone = scene.add.zone(x, y, w, h).setOrigin(0, 0).setInteractive({ useHandCursor: true });
    zone.on("pointerdown", press);
    zone.on("pointerup", () => release(true));
    zone.on("pointerout", () => release(false));
    zone.on("pointerupoutside", () => release(false));

    return { zone, shade };
}

/* ── 세로로 쌓는 덩이의 셈 ──────────────────────────────────────
   장부 화면이 덩이(맡은 돈 · 얻은 돈 · 지갑 · 갚을 돈)를 세로로 쌓을 때 쓰는 산수만
   떼어 둔 것이다. Phaser 를 안 부르므로 브라우저 없이 테스트가 된다.

   **왜 떼어 냈나.** 여기서 사이(gap)의 개수를 한 번 잘못 셌다 — 연대기 띠 뒤에도
   사이가 하나 붙는데 그것을 안 세서, 남는 세로를 나눌 때 예산 밖에서 사이가 생기고
   마지막 덩이가 버튼 띠 밑으로 밀려 잘렸다. 덩이가 셋일 때는 여유에 묻혀 있다가
   지갑이 들어와 넷이 되면서 드러났다. **스크린샷으로는 그때그때만 잡히는 고장**이라
   셈을 값으로 만들어 테스트가 붙잡게 한다. */

export const STACK = { ROW: 20, HEAD: 18, INNER: 6, GAP: 9, GAP_MAX: 34 } as const;

export function blockH(rows: number): number {
    return STACK.HEAD + rows * STACK.ROW + STACK.INNER * 2;
}

export function stackGaps(blocks: number, headH: number): number {
    return Math.max(0, blocks - 1) + (headH > 0 ? 1 : 0);
}

export function stackH(rowCounts: readonly number[], headH: number): number {
    const sum = rowCounts.reduce((a, n) => a + blockH(n), 0);
    return sum + STACK.GAP * stackGaps(rowCounts.length, headH) + headH;
}

export interface StackPlan {
    gap: number;
    used: number;
    top: number;
}

export function stackPlan(rowCounts: readonly number[], headH: number, room: number): StackPlan {
    const gaps = stackGaps(rowCounts.length, headH);
    const base = stackH(rowCounts, headH);
    const spare = Math.max(0, room - base);
    const gap = STACK.GAP + Math.min(STACK.GAP_MAX, Math.floor(spare / Math.max(1, gaps)));
    const used = base - STACK.GAP * gaps + gap * gaps;
    return { gap, used, top: Math.max(0, Math.floor((room - used) / 2)) };
}

/**
 * 창이 좁으면 **어느 줄을 버릴지** 정한다. 살아남는 줄의 자리번호를 덩이별로 낸다.
 *
 * ── 왜 화면에서 떼어 냈나 ─────────────────────────────────────
 * 이 셈이 씬 안의 닫힌 함수로 있던 동안 **눕힌 화면에서 장부가 통째로 얼어붙었다.**
 * 마지막 패스가 이미 다 버린 덩이에 `splice(-1, 1)` 을 걸었는데, 그건 빈 배열에서
 * 아무것도 안 지우면서 **「하나 버렸다」고 답한다.** 부르는 쪽의 `while` 은 그 말을
 * 믿고 영영 돌았다. 세로가 넉넉한 세로 화면에서는 덩이가 0 줄까지 안 가서 안 났고,
 * 캔버스라 프레임이 멈춰도 화면은 마지막 그림 그대로라 **눈으로는 티도 안 났다.**
 * 값으로 빼 두면 테스트가 붙잡는다 — `stackPlan` 을 뺀 것과 같은 이유다.
 *
 * ── 버리는 순서 ──────────────────────────────────────────────
 * ① 없어도 되는 줄 → ② 덩이의 가운데 줄 → ③ 덩이의 마지막 줄. 덩이마다 **뒤에서부터**
 * 본다. 마지막 줄이 맨 나중인 것은 **그 줄이 그 덩이의 결론**이라서다 —
 * 「챕터 끝에 3,000만」을 버리고 「새로 지는 빚 +3,000만」만 남기면 결국 얼마가
 * 되는지가 사라진다.
 *
 * @param keep 덩이별 줄의 「지켜야 하는가」. `false` 면 제일 먼저 버린다.
 * @returns 덩이별로 **살아남은 줄의 원래 자리번호**(오름차순).
 */
export function fitRows(
    keep: readonly (readonly boolean[])[], headH: number, room: number,
): number[][] {
    const live = keep.map(rows => rows.map((_, i) => i));
    // **다 버린 덩이는 자리를 안 먹는다.** 화면이 그런 덩이를 아예 안 그리므로
    // (머리도 검은 화면도 없다) 예산에서도 빼야 한다. 안 빼면 **안 보이는 덩이 다섯을
    // 먹여 살리느라 보이는 줄을 전부 굶긴다** — 눕힌 화면의 장부가 연대기 띠 하나만
    // 남고 나머지가 텅 빈 은색 판이었던 이유가 이것이다.
    const height = () => stackH(live.map(r => r.length).filter(n => n > 0), headH);

    const dropOne = (pass: "optional" | "middle" | "last"): boolean => {
        for (let i = live.length - 1; i >= 0; i--) {
            const idx = live[i]!;
            // **다 버린 덩이는 건너뛴다.** 이 한 줄이 그 무한 루프를 막는다.
            if (idx.length === 0) continue;
            const from = pass === "middle" ? idx.length - 2 : idx.length - 1;
            const to = pass === "last" ? idx.length - 1 : 0;
            for (let j = from; j >= to; j--) {
                if (pass === "optional" && keep[i]![idx[j]!]!) continue;
                idx.splice(j, 1);
                return true;
            }
        }
        return false;
    };

    for (const pass of ["optional", "middle", "last"] as const) {
        while (height() > room && dropOne(pass)) { /* 다 버릴 때까지 */ }
    }
    return live;
}

/**
 * 이미 만들어 둔 글자의 크기를 바꾼다. **`setFontSize` 를 직접 부르지 말 것.**
 *
 * ── 왜 이 함수가 있나 ──────────────────────────────────────
 * `mkText` 는 선명하게 그리려고 글자를 `k` 배 크기로 굽고 `1/k` 로 줄여 붙인다. 그래서
 * 나중에 `setFontSize(10)` 을 부르면 구워진 크기가 10 이 되고, 거기에 `1/k` 가 곱해져
 * **화면에는 10/k 로 나온다** — DPR 3 폰에서 3.3px 이다.
 *
 * 칸에 안 들어가는 글자를 줄이는 자리마다 이 일이 벌어지고 있었다. 「10px 아래로는 안
 * 줄인다」는 바닥값이 실제로는 3.3px 을 막지 못했고, 버튼 부제가 옆 칸의 부제보다
 * 눈에 띄게 작게 나왔다 — 폰에서만 그랬고 데스크톱(k=1)에서는 멀쩡했다.
 *
 * @param px 화면에 **실제로 보일** 크기.
 */
export function setSize(scene: Phaser.Scene, t: Phaser.GameObjects.Text, px: number): void {
    t.setFontSize(px * pxOf(scene));
}

export const MIN_FS = 10;
