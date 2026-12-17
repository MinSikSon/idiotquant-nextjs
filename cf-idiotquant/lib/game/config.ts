// Phaser 게임 설정 한 곳.
//
// ── 이 파일이 서버에서 평가되면 안 된다 ──────────────────────────────
// 여기서 `phaser` 를 정적으로 import 하고 있고, Phaser 는 모듈이 로드되는 순간
// `window` · `document` 를 만진다. Next.js 의 서버 렌더링 단계에는 그 둘이 없으므로
// 이 파일이 서버 그래프에 들어오면 그대로 터진다.
//
// 그래서 **아무도 이 파일을 정적으로 import 하지 않는다.** PhaserGame.tsx 가
// `await import("@/lib/game/config")` 로 useEffect 안에서만 불러온다 — 그 시점은
// 브라우저이고, window 가 있다.

import Phaser from "phaser";
import { C, designSize, pixelScale } from "@/lib/game/ui/theme";
import { TradingScene } from "@/lib/game/scenes/TradingScene";
import { setGameLocale } from "@/lib/game/i18n";
import type { Locale } from "@/i18n/locales";

export interface GameOptions {
    parent: HTMLElement;
    insightPoints?: number;
    fontFamily?: string;
    locale?: Locale;
}

export function createGameConfig(o: GameOptions): Phaser.Types.Core.GameConfig {
    setGameLocale(o.locale ?? "ko");
    const { width, height } = designSize(o.parent.clientWidth, o.parent.clientHeight);

    const k = pixelScale(typeof window === "undefined" ? 1 : window.devicePixelRatio);

    return {
        type: Phaser.AUTO,
        parent: o.parent,
        width: width * k,
        height: height * k,
        backgroundColor: C.bg,

        scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
        },

        // **pixelArt 를 안 켠다.** 이 게임에는 스프라이트가 한 장도 없다 — 차트도 카드도
        // 전부 Graphics(도형)와 Text 다. pixelArt 는 그 대가로 두 가지를 한다:
        // 안티에일리어싱을 끄고, 캔버스에 `image-rendering: pixelated` 를 건다. 그러면
        // 글자 한 획이 계단이 된다 — 글씨가 거칠어 보이던 이유다.
        //
        // roundPixels 는 남긴다. 버퍼가 물리 픽셀 격자가 된 지금은 이 반올림이 **물리
        // 픽셀 단위**라, 1px 선과 글자가 픽셀 경계에 정확히 붙는다.
        roundPixels: true,

        input: { activePointers: 2 },

        banner: false,

        scene: [TradingScene],
        callbacks: {
            preBoot: game => {
                game.registry.set("pixelScale", k);
                if (o.insightPoints !== undefined) game.registry.set("insightPoints", o.insightPoints);
                if (o.fontFamily && o.locale !== "ja") game.registry.set("fontFamily", o.fontFamily);
            },
        },
    };
}
