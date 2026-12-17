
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
