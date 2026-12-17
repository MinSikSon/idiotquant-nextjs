import type { buildTreeView } from "@/app/(screener)/screener/build";
import styles from "./mailing.module.css";

export function BuildTree({ trees }: { trees: ReturnType<typeof buildTreeView> }) {
    return <div className={styles.mailTrees}>
        {trees.map(tree => <div key={tree.label}>
            <b>{tree.label} <small>{tree.points}</small></b>
            <span>{tree.desc}</span>
            {tree.tiers.map((tier, index) => <div key={index} className={styles.mailTier}
                data-link={index ? tier.some(node => node.level > 0) ? "on" : "off" : undefined}>
                {tier.map(node => <div key={node.icon} className={styles.mailNode}>
                    <i data-level={node.level > 0} data-locked={node.locked}>{node.icon}</i>
                    <Pips level={node.level} max={node.max} locked={node.locked} />
                </div>)}
            </div>)}
        </div>)}
    </div>;
}

export function Pips({ level, max, locked = false }: { level: number; max: number; locked?: boolean }) {
    return <span className={styles.mailPips} data-locked={locked} aria-hidden="true">
        {Array.from({ length: max }, (_, i) => <i key={i} data-on={i < level} />)}
    </span>;
}
