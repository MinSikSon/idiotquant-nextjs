import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { IBM_Plex_Mono, IBM_Plex_Sans_KR } from "next/font/google";
import { RouteMessages } from "@/i18n/RouteMessages";

export const viewport: Viewport = { viewportFit: "auto" };

const galmuri = localFont({
    src: [
        { path: "./fonts/Galmuri11.woff2", weight: "400", style: "normal" },
        { path: "./fonts/Galmuri11-Bold.woff2", weight: "700", style: "normal" },
    ],
    variable: "--font-pixel",
    display: "swap",
    adjustFontFallback: false,
    fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

const plexMono = IBM_Plex_Mono({
    weight: ["400", "600"],
    subsets: ["latin"],
    variable: "--font-plex-mono",
    display: "swap",
});

const plexKr = IBM_Plex_Sans_KR({
    weight: ["400", "600"],
    preload: false,
    variable: "--font-plex-kr",
    display: "swap",
});


export default function GameLayout({ children }: { children: React.ReactNode }) {
    return (
        <div
            id="game-canvas"
            className={`${galmuri.variable} ${plexMono.variable} ${plexKr.variable}`}
        >
            <RouteMessages route="game">{children}</RouteMessages>
        </div>
    );
}
