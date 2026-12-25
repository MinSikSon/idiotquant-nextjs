"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CONTROL_FOCUS_CLS } from "@/lib/ui-controls";
import { ADMIN_GROUPS, ADMIN_SHORTCUTS, STANDALONE_ADMIN_PATHS, currentAdminPage, type AdminPage } from "./adminNav";
import { AdminTodosProvider, useAdminTodos } from "./AdminTodos";

function Badge({ count }: { count: number }) {
    if (!count) return null;
    return <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-[0.6875rem] font-bold text-brand-on tabular-nums">{count}</span>;
}

const sideItemCls = (active: boolean) => cn(
    "flex min-h-9 w-full items-center justify-between gap-2 rounded-lg px-3 text-sm transition-colors",
    CONTROL_FOCUS_CLS,
    active
        ? "bg-surface-muted/80 font-semibold text-neutral-900 dark:bg-surface-dark-muted dark:text-neutral-50"
        : "font-medium text-neutral-600 hover:bg-surface-muted-hover hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-surface-dark-hover dark:hover:text-neutral-100",
);

const tabCls = (active: boolean) => cn(
    "inline-flex min-h-11 shrink-0 items-center whitespace-nowrap border-b-2 px-0.5 text-sm font-semibold",
    CONTROL_FOCUS_CLS,
    active ? "border-brand-ink text-brand-ink" : "border-transparent text-neutral-600 hover:text-brand-ink dark:text-neutral-300",
);

function AdminNavigation() {
    const t = useTranslations("admin.shell");
    const pathname = usePathname();
    const current = currentAdminPage(pathname);
    const { countFor } = useAdminTodos();
    const pageCount = (page: AdminPage) => countFor(page.id);
    const currentGroup = ADMIN_GROUPS.find(group => group.id === current.group)!;

    return <>
        <nav aria-label={t("menu")} className="sticky top-12 hidden max-h-[calc(100vh-3rem)] w-56 shrink-0 self-start overflow-y-auto py-4 pl-4 md:block lg:pl-6">
            <p className="px-3 pb-1 text-lg font-bold tracking-tight">{t("title")}</p>
            {ADMIN_GROUPS.map(group => (
                <div key={group.id}>
                    {group.pages.length > 1 && <p className="px-3 pb-1 pt-4 text-xs font-semibold text-neutral-600 dark:text-neutral-400">{t(`groups.${group.id}`)}</p>}
                    {group.pages.map(page => (
                        <Link key={page.id} href={page.href} aria-current={current.page === page.id ? "page" : undefined} className={sideItemCls(current.page === page.id)}>
                            <span className="truncate">{t(`pages.${page.id}`)}</span>
                            <Badge count={pageCount(page)} />
                        </Link>
                    ))}
                </div>
            ))}
            <p className="px-3 pb-1 pt-4 text-xs font-semibold text-neutral-600 dark:text-neutral-400">{t("shortcuts")}</p>
            {ADMIN_SHORTCUTS.map(link => (
                <Link key={link.id} href={link.href} className={sideItemCls(false)}>
                    <span className="truncate">{t(`links.${link.id}`)}</span>
                    <ArrowUpRight size={14} aria-hidden="true" className="shrink-0" />
                </Link>
            ))}
        </nav>
        <div className="service-container md:hidden">
            <nav aria-label={t("menu")} className="flex gap-x-4 overflow-x-auto border-b border-neutral-300 dark:border-border-subtle-dark">
                {ADMIN_GROUPS.map(group => (
                    <Link key={group.id} href={group.pages[0].href} aria-current={current.group === group.id ? "page" : undefined} className={tabCls(current.group === group.id)}>
                        {t(`groups.${group.id}`)}
                        <Badge count={group.pages.reduce((sum, page) => sum + pageCount(page), 0)} />
                    </Link>
                ))}
            </nav>
            {currentGroup.pages.length > 1 && (
                <nav aria-label={t("subMenu")} className="flex gap-x-4 overflow-x-auto">
                    {currentGroup.pages.map(page => (
                        <Link key={page.id} href={page.href} aria-current={current.page === page.id ? "page" : undefined} className={cn(tabCls(current.page === page.id), "min-h-10 text-[0.8125rem]")}>
                            {t(`pages.${page.id}`)}
                            <Badge count={pageCount(page)} />
                        </Link>
                    ))}
                </nav>
            )}
        </div>
    </>;
}

export function AdminShortcutList() {
    const t = useTranslations("admin.shell");
    return <section aria-labelledby="admin-shortcuts" className="md:hidden">
        <h2 id="admin-shortcuts" className="mb-2 text-sm font-semibold">{t("shortcuts")}</h2>
        <div className="flex flex-wrap gap-2">
            {ADMIN_SHORTCUTS.map(link => (
                <Link key={link.id} href={link.href} className={cn("service-button inline-flex min-h-11 items-center px-3.5 text-sm font-semibold", CONTROL_FOCUS_CLS)}>
                    {t(`links.${link.id}`)}
                </Link>
            ))}
        </div>
    </section>;
}

export default function AdminShell({ children }: { children: ReactNode }) {
    const pathname = usePathname();
    if (STANDALONE_ADMIN_PATHS.includes(pathname)) return children;
    return <AdminTodosProvider>
        <div className="md:flex md:items-start">
            <AdminNavigation />
            <div className="min-w-0 flex-1">{children}</div>
        </div>
    </AdminTodosProvider>;
}
