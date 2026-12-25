export type AdminPageId = "home" | "members" | "requests" | "refunds" | "trading" | "mailing" | "tickerMap" | "usage" | "settings";
export type AdminGroupId = "home" | "billing" | "operations" | "data" | "settings";
export type AdminPage = { id: AdminPageId; href: string };

export const ADMIN_GROUPS: readonly { id: AdminGroupId; pages: readonly AdminPage[] }[] = [
    { id: "home", pages: [{ id: "home", href: "/admin" }] },
    { id: "billing", pages: [
        { id: "members", href: "/admin/billing" },
        { id: "requests", href: "/admin/billing/requests" },
        { id: "refunds", href: "/admin/billing/refunds" },
    ] },
    { id: "operations", pages: [
        { id: "trading", href: "/admin/trading" },
        { id: "mailing", href: "/admin/mailing" },
    ] },
    { id: "data", pages: [
        { id: "tickerMap", href: "/admin/ticker-map" },
        { id: "usage", href: "/admin/usage" },
    ] },
    { id: "settings", pages: [{ id: "settings", href: "/admin/settings" }] },
];

export const ADMIN_SHORTCUTS = [
    { id: "portfolio", href: "/balance" },
    { id: "compare", href: "/compare" },
    { id: "legacyScreener", href: "/screener/legacy" },
    { id: "paddleTest", href: "/admin/billing/paddle" },
] as const;

export const STANDALONE_ADMIN_PATHS = ["/admin/billing/paddle"];

const matches = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

export function currentAdminPage(pathname: string): { group: AdminGroupId; page: AdminPageId } {
    let best = { group: "home" as AdminGroupId, page: "home" as AdminPageId, length: 0 };
    for (const group of ADMIN_GROUPS) {
        for (const page of group.pages) {
            if (matches(pathname, page.href) && page.href.length > best.length) {
                best = { group: group.id, page: page.id, length: page.href.length };
            }
        }
    }
    return { group: best.group, page: best.page };
}
