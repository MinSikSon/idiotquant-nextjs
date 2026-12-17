
import GameBoundary from "./GameBoundary";
import Rogue from "./Rogue";
import styles from "./games.module.css";

export default function RoguePage() {
    return (
        <div id="rogue-root" className={`${styles.terminal} h-[calc(100svh-48px)] w-full bg-[var(--rg-bg)] md:h-dvh`}>
            {/* 판이 터져도 이 주소가 영영 안 열리는 일은 없게 한다 — `GameBoundary` 머리말 참고. */}
            <GameBoundary>
                <Rogue />
            </GameBoundary>
        </div>
    );
}
