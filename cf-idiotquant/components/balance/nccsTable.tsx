"use client";

import React from "react";
import { useTranslations } from "next-intl";
import * as ScrollArea from "@radix-ui/react-scroll-area";
import * as Tooltip from "@radix-ui/react-tooltip";
import { KoreaInvestmentOverseasNccs, KoreaInvestmentOverseasNccsOutput } from "@/lib/features/koreaInvestmentUsMarket/koreaInvestmentUsMarketSlice";

interface Props {
    data: KoreaInvestmentOverseasNccs;
    className?: string;
}

const HEADERS: { key: keyof KoreaInvestmentOverseasNccsOutput | "actions"; small?: boolean }[] = [
    { key: "ord_dt", small: true },
    { key: "ord_tmd", small: true },
    { key: "odno" },
    { key: "orgn_odno" },
    { key: "prdt_name" },
    { key: "sll_buy_dvsn_cd_name" },
    { key: "tr_mket_name" },
    { key: "tr_crcy_cd" },
    { key: "natn_kor_name" },
    { key: "ft_ord_qty" },
    { key: "ft_ccld_qty" },
    { key: "nccs_qty" },
    { key: "ft_ord_unpr3" },
    { key: "ft_ccld_unpr3" },
    { key: "ft_ccld_amt3" },
    { key: "prcs_stat_name" },
    { key: "rjct_rson_name" },
    { key: "loan_dt", small: true },
    { key: "usa_amk_exts_rqst_yn" },
    { key: "splt_buy_attr_name" },
    { key: "actions" },
];

export default function OverseasNccsTable({ data, className = "" }: Props) {
    const t = useTranslations("balanceOrders");
    const rows = data?.output ?? [];

    return (
        <div className={`w-full ${className}`}>
            {/* 상태 바 */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2 text-xs text-neutral-500 dark:text-neutral-400">
                <span className="font-bold text-neutral-700 dark:text-neutral-200">{t("nccsTitle")}</span>
                <span>{t("statusLabel")} <span className="font-medium">{data?.state}</span></span>
                {data?.msg1 && <span className="text-neutral-400 truncate">{data?.rt_cd} · {data?.msg1}</span>}
            </div>

            {/* Radix ScrollArea를 써서 가로 스크롤과 세로 스크롤을 모두 잡아줍니다. */}
            <ScrollArea.Root className="rounded-md border border-slate-200">
                <ScrollArea.Viewport className="w-full h-[420px]">
                    <div className="min-w-[1200px]">{/* table min width to force horizontal scroll on small screens */}
                        <table className="w-full table-auto border-collapse">
                            <thead>
                                <tr>
                                    {HEADERS.map((h, idx) => (
                                        <th
                                            key={String(h.key)}
                                            className={`px-3 py-2 text-left text-xs font-medium uppercase tracking-wider bg-white dark:!bg-black border-b sticky top-0 z-20` +
                                                (idx === 0 ? "left-0 shadow-none" : "")}
                                            style={{
                                                ...(idx === 0 ? { position: "sticky", left: 0, zIndex: 30 } : {}),
                                            }}
                                        >
                                            <div className="flex items-center gap-2">
                                                <span>{t(`col.${String(h.key)}` as never)}</span>
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={HEADERS.length} className="p-6 text-center text-sm">
                                            {t("noResult")}
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map((row, rIndex) => (
                                        <tr key={`${row.odno ?? rIndex}-${rIndex}`} className={rIndex % 2 === 0 ? "bg-white dark:!bg-black" : "!bg-slate-50 dark:!bg-slate-800"}>
                                            {HEADERS.map((h, cIndex) => {
                                                if (h.key === "actions") {
                                                    return (
                                                        <td key={`cell-${rIndex}-${cIndex}`} className="px-3 py-2 whitespace-nowrap border-b">
                                                            <div className="flex gap-2">
                                                                <button className="text-xs px-2 py-1 rounded-md !bg-slate-100 dark:!bg-slate-900 hover:!bg-slate-200">{t("detail")}</button>
                                                                <button className="text-xs px-2 py-1 rounded-md bg-neutral-100 dark:!bg-slate-900 hover:!bg-neutral-100 dark:bg-neutral-800">{t("cancel")}</button>
                                                            </div>
                                                        </td>
                                                    );
                                                }

                                                const key = h.key as keyof KoreaInvestmentOverseasNccsOutput;
                                                const value = row[key] ?? "-";

                                                // ord_dt, ord_tmd 등은 작게 표시
                                                const small = !!h.small;

                                                return (
                                                    <td key={`cell-${rIndex}-${cIndex}`} className={`px-3 py-2 align-top border-b ${rIndex % 2 === 0 ? "bg-white dark:!bg-black" : "!bg-slate-50 dark:!bg-slate-800"}`} style={cIndex === 0 ? { position: "sticky", left: 0, zIndex: 10 } : {}}>
                                                        <Tooltip.Root>
                                                            <Tooltip.Trigger asChild>
                                                                <div className="max-w-[220px] truncate" title={String(value)}>
                                                                    <div className={`text-sm ${small ? "text-xs" : "text-sm"}`}>
                                                                        {String(value)}
                                                                    </div>
                                                                </div>
                                                            </Tooltip.Trigger>
                                                            <Tooltip.Portal>
                                                                <Tooltip.Content side="top" align="center" className="rounded-md px-2 py-1 text-xs !bg-slate-800">
                                                                    {String(value)}
                                                                    <Tooltip.Arrow className="fill-current " />
                                                                </Tooltip.Content>
                                                            </Tooltip.Portal>
                                                        </Tooltip.Root>
                                                    </td>
                                                );
                                            })}
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </ScrollArea.Viewport>

                <ScrollArea.Scrollbar orientation="horizontal" className="flex select-none touch-none p-0.5 !bg-slate-100" />
                <ScrollArea.Scrollbar orientation="vertical" className="flex select-none touch-none p-0.5 !bg-slate-100" />
                <ScrollArea.Corner />
            </ScrollArea.Root>
        </div>
    );
}
