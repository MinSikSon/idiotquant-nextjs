export interface RunHighlight {
    log: string;
    score: number;
}

import { rogueLocale, tr } from "./i18n";

/**
 * 기록 글을 가려내는 틀은 **기록이 쓰인 말**로 짜야 한다 — 기록은 만들어진 순간의 언어로
 * 쌓인다(`i18n.ts`). 그래서 틀을 사전(`rogueRunHighlights`)에 두고 언어마다 한 번만 만든다.
 */
const compiled = new Map<string, RegExp>();
function pattern(name: string): RegExp {
    const key = `${rogueLocale()}:${name}`;
    let re = compiled.get(key);
    if (!re) {
        re = new RegExp(tr(`rogueRunHighlights.${name}`), "i");
        compiled.set(key, re);
    }
    return re;
}

function messageBody(log: string): string {
    return log
        .replace(/^T:\d+\s*/, "")
        .replace(/^[1-4]P(?:▸)?\s*/, "");
}

function dangerScore(body: string): number {
    if (pattern("fatal").test(body)) return 100;
    const damage = pattern("damage").exec(body);
    if (damage) return 40 + Number(damage[1] ?? damage[2]);
    if (pattern("hazard").test(body)) return 30;
    return 0;
}

function itemScore(body: string): number {
    const pickup = /^[a-z]\)\s+(.+)$/.exec(body);
    if (!pickup) return 0;
    const item = pickup[1];
    if (pattern("common").test(item)) return 0;
    if (pattern("legendary").test(item)) return 100;
    if (pattern("valuable").test(item)) return 60;
    return 25;
}

function topHighlights(logs: string[], scoreOf: (body: string) => number): RunHighlight[] {
    return logs
        .map((log, index) => ({ log, index, score: scoreOf(messageBody(log)) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score || b.index - a.index)
        .slice(0, 3)
        .sort((a, b) => a.index - b.index)
        .map(({ log, score }) => ({ log, score }));
}

export function runHighlights(logs: string[]) {
    const visibleLogs = logs.filter((log) => !log.startsWith("· "));
    return {
        dangers: topHighlights(visibleLogs, dangerScore),
        finds: topHighlights(visibleLogs, itemScore),
    };
}
