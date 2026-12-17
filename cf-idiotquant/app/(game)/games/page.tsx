
import GameBoundary from "./GameBoundary";
import Rogue from "./Rogue";
import styles from "./games.module.css";

export default function RoguePage() {
    return (
        <div id="rogue-root" className={`${styles.terminal} h-[calc(100svh-48px)] w-full bg-[var(--rg-bg)] md:h-dvh`}>
            <GameBoundary>
                <Rogue />
            </GameBoundary>
        </div>
    );
}
