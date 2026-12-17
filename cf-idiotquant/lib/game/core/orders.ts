
import { gameT } from "../i18n";

export type OrderBlock =
    | "none" | "noClient" | "done" | "refused" | "soldToday"
    | "fullyInvested" | "notEnoughCash";

export const MIN_ORDER_RATIO = 0.01;

export interface OrderCheck {
    hasClient: boolean;
    recommended: boolean;
    traded: boolean;
    cash: number;
    incoming: number;
    equity: number;
    price: number;
}

export function recommendBlock(c: OrderCheck): OrderBlock {
    if (!c.hasClient) return "noClient";
    if (c.recommended) return c.traded ? "done" : "refused";
    if (c.traded) return "soldToday";
    const funds = Math.max(0, c.cash) + Math.max(0, c.incoming);
    if (c.equity > 0 && funds < c.equity * MIN_ORDER_RATIO) return "fullyInvested";
    if (c.price <= 0 || Math.floor(funds / 2) < c.price) return "notEnoughCash";
    return "none";
}

export function blockSay(b: OrderBlock): { label: string; sub: string } {
    if (b === "none") return { label: "", sub: "" };
    const t = gameT("game");
    return { label: t(`orders.${b}.label`), sub: t(`orders.${b}.sub`) };
}


export type SellBlock = "none" | "nothing" | "tradedToday";

export function sellBlock(p: { shares: number; traded: boolean }): SellBlock {
    if (p.traded) return "tradedToday";
    if (p.shares <= 0) return "nothing";
    return "none";
}

export function sellSay(b: SellBlock): { label: string; sub: string } {
    const t = gameT("game");
    return { label: t(`sell.${b}.label`), sub: b === "tradedToday" ? t("sell.tradedToday.sub") : "" };
}


export type ResearchBlock =
    | "none" | "thisStock" | "otherStock" | "afterRecommend" | "soldToday" | "noEnergy";

export function researchBlock(p: {
    researchedThis: boolean;
    otherThesis: string | null;
    recommended: boolean;
    traded: boolean;
    energy: number;
    cost: number;
}): ResearchBlock {
    if (p.researchedThis) return "thisStock";
    if (p.otherThesis !== null) return "otherStock";
    if (p.recommended) return "afterRecommend";
    if (p.traded) return "soldToday";
    if (p.energy < p.cost) return "noEnergy";
    return "none";
}

export function researchSay(b: ResearchBlock, p: { other: string | null; cost: number }): string {
    return gameT("game")(`research.${b}`, { cost: p.cost, other: p.other ?? "" });
}
