"use client";

import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useViewAsUser } from "@/lib/viewAsUser";
import { AlertTriangle, Info } from 'lucide-react';
import {
  financialFreshness,
  collectionFinancialFreshness,
  visibleFinancialSourceLabel,
  type FinancialPeriod,
} from '@/lib/utils/financialFreshness';

export default function FinancialFreshnessNotice(props: {
  periods: FinancialPeriod[];
  banner?: boolean;
  compact?: boolean;
  source?: string | null;
  collectionDate?: unknown;
}) {
  const t = useTranslations("common.freshness");
  const { data: session } = useSession();
  const viewAsUser = useViewAsUser();
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === "admin" && !viewAsUser;
  const { periods, banner = false, compact = false, source } = props;
  const collected = 'collectionDate' in props;
  const result = collected
    ? collectionFinancialFreshness(periods, props.collectionDate)
    : financialFreshness(periods);
  const sourceLabel = visibleFinancialSourceLabel(source, isAdmin);
  if (result.status === 'fresh' && !sourceLabel) return null;
  const Icon = result.status === 'stale' ? AlertTriangle : Info;
  const tone =
    result.status === 'stale'
      ? 'text-amber-800 dark:text-amber-300'
      : 'text-neutral-500 dark:text-neutral-400';
  if (!banner)
    return (
      <span
        className={`inline-flex max-w-full ${compact ? "items-center overflow-hidden whitespace-nowrap" : "flex-col items-start"} text-[10px] font-medium ${tone}`}
        title={`${sourceLabel ? `${t('source', { source: sourceLabel })}. ` : ''}${result.message}${!collected && result.periods ? ` (${result.periods})` : ''}`}
      >
        <span className="inline-flex min-w-0 items-center gap-1">
          <Icon size={11} className="shrink-0" aria-hidden="true" />
          <span className={compact ? "truncate" : undefined}>{sourceLabel}{sourceLabel && result.status !== 'fresh' ? ' · ' : ''}{result.status !== 'fresh' ? result.label : ''}</span>
        </span>
        {!compact && collected && result.status !== 'fresh' && (
          <span className="mt-0.5 text-[10px] font-normal leading-4">{result.message}</span>
        )}
      </span>
    );
  return (
    <aside
      role="note"
      aria-label={result.status === 'fresh' ? t('sourceLabel') : result.label}
      className={`mb-4 flex items-start gap-2.5 rounded-xl border p-3 sm:p-4 ${tone} ${result.status === 'stale' ? 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20' : 'border-neutral-200 bg-white dark:border-neutral-700 dark:bg-surface-dark-card'}`}
    >
      <Icon size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <div>
        <p className="text-sm font-semibold">{result.status === 'fresh' ? t('source', { source: sourceLabel ?? '' }) : result.label}</p>
        <p className="mt-1 text-xs leading-5">{result.status === 'fresh' ? t(source === 'sec' ? 'basisAnnual' : 'basis', { periods: result.periods }) : `${sourceLabel ? `${t('source', { source: sourceLabel })}. ` : ''}${result.message}`}</p>
      </div>
    </aside>
  );
}
