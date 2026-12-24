'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Mail } from 'lucide-react';
import { useStrategyText } from '@/i18n/strategy-labels';
import { apiRequest } from '@/lib/features/apiRequest';
import { MAILING_PICKS_PER_MARKET } from '../build';
import { buildWords } from '../buildWords';
import { discoveryTitle, readDiscoveryCode } from '../discovery';
import type { SavedScreenerBuild } from '../savedBuild';
import { useDiscoveryText } from './DiscoveryEditor';
import { StockTable, type PreviewMarket, type PreviewStock } from './StockTable';
import { ToolSheet } from './ToolSheet';
import sheet from './toolSheet.module.css';
import styles from '../screener.module.css';

export type MailingSettings = {
    accountEmail: string | null;
    recipient: string | null;
    pendingRecipient: string | null;
    cloudflarePending?: boolean;
    recipientNeedsVerification?: boolean;
    points?: number;
};

type Action = 'subscribe' | 'unsubscribe' | 'confirm' | 'check-verification' | 'send-now';
type Status = { message: string; error: boolean };

const TEST_POLL_LIMIT = 600_000;

export function MailingButton({ signedIn, settings, saved, unsaved, picks, onOpenStock, onSettings, onReload, initialOpen, confirmToken, onSettled }: {
    signedIn: boolean;
    settings: MailingSettings | null | undefined;
    saved: SavedScreenerBuild | null;
    unsaved: boolean;
    picks: PreviewMarket[];
    onOpenStock: (country: PreviewMarket['country'], stock: PreviewStock) => void;
    onSettings: (settings: MailingSettings) => void;
    onReload: () => void;
    initialOpen: boolean;
    confirmToken: string | null;
    onSettled: () => void;
}) {
    const t = useTranslations('mailingSettings');
    const locale = useLocale();
    const discoveryText = useDiscoveryText();
    const strategyText = useStrategyText();
    const [open, setOpen] = useState(initialOpen);
    const [email, setEmail] = useState<string | null>(null);
    const [pending, setPending] = useState<Action | null>(null);
    const [status, setStatus] = useState<Status | null>(null);
    const [token, setToken] = useState(confirmToken);
    const stopPolling = useRef<() => void>(() => {});

    const subscribed = Boolean(settings?.recipient && !settings.recipientNeedsVerification);
    const settled = subscribed || !!settings?.pendingRecipient;
    const address = email ?? settings?.pendingRecipient ?? settings?.recipient ?? settings?.accountEmail ?? '';
    const savedBuild = saved && readDiscoveryCode(saved.code);
    const buildName = savedBuild && discoveryTitle(savedBuild.recipe.build,
        savedBuild.recipe.strategy && strategyText(savedBuild.recipe.strategy),
        tree => buildWords(discoveryText, savedBuild.country).tree(tree).label, discoveryText('unnamed'));
    const markets = saved && (saved.view === 'both' ? ['KR', 'US'] as const : [saved.view]);

    useEffect(() => () => stopPolling.current(), []);
    const close = () => {
        setOpen(false);
        onSettled();
    };

    const pollTest = (id: string, recipient: string) => {
        const startedAt = Date.now();
        let timer: ReturnType<typeof setTimeout>;
        let active = true;
        stopPolling.current = () => { active = false; clearTimeout(timer); };
        const check = async () => {
            const result = await apiRequest(`/billing/mailing?testRequestId=${encodeURIComponent(id)}`);
            if (!active) return;
            const elapsed = Date.now() - startedAt;
            if (result.success && result.data.status === 'sent') setStatus({ message: t('testSent', { recipient }), error: false });
            else if (result.success && result.data.status === 'failed') setStatus({ message: t('testFailed'), error: true });
            else if ((result.success && result.data.status === 'unknown') || elapsed >= TEST_POLL_LIMIT || [400, 401, 403, 404].includes(result.status)) {
                setStatus({ message: t('testUnknown'), error: true });
            } else timer = setTimeout(check, elapsed < 60_000 ? 2000 : 10_000);
        };
        void check();
    };

    const run = async (action: Action) => {
        if (pending) return;
        setPending(action);
        setStatus(null);
        stopPolling.current();
        const body = action === 'subscribe' ? { action, email: address.trim(), locale }
            : action === 'confirm' ? { action, token, locale } : { action, locale };
        const result = await apiRequest('/billing/mailing', { method: 'POST', body });
        setPending(null);
        if (!result.success) {
            setStatus({ message: result.error, error: true });
            return;
        }
        if (action === 'send-now') {
            setStatus({ message: t(result.status === 202 ? 'testAccepted' : 'testSent', { recipient: result.data.recipient }), error: false });
            if (result.status === 202 && typeof result.data.requestId === 'string') pollTest(result.data.requestId, result.data.recipient);
            return;
        }
        const next: MailingSettings = result.data;
        onSettings(next);
        setEmail(null);
        if (action === 'confirm') {
            setToken(null);
            onSettled();
        }
        const message = action === 'unsubscribe' ? t('unsubscribed')
            : next.pendingRecipient ? t('verifySent')
            : action === 'confirm' ? t('confirmed')
            : action === 'subscribe' ? t('subscribed') : null;
        if (message) setStatus({ message, error: false });
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        void run('subscribe');
    };

    const state = settings?.pendingRecipient ? 'pending' : subscribed ? 'verified' : settings?.recipientNeedsVerification ? 'pending' : null;
    const stateLabel = settings?.pendingRecipient ? t('pending') : subscribed ? t('verified') : settings?.recipientNeedsVerification ? t('reverify') : null;
    const busy = pending !== null;

    return <>
        <button type="button" className={styles.mailToggle} data-on={subscribed} data-tool="mail" aria-haspopup="dialog" aria-expanded={open}
            aria-label={subscribed ? `${t('open')} · ${t('verified')}` : t('open')} onClick={() => setOpen(true)}>
            <span className={styles.mailIcon}><Mail size={24} strokeWidth={2} aria-hidden="true" /></span>
            <span className={styles.toolLabel}>{t('short')}</span>
        </button>
        {open && <ToolSheet title={t('title')} closeLabel={t('close')} anchor='[data-tool="mail"]' onClose={close} onSubmit={submit}>
            {!signedIn ? <>
                <p className={sheet.quiet}>{t('signInHint')}</p>
                <Link href={`/login?${new URLSearchParams({ callbackUrl: '/screener?mailing=1' })}`}
                    className="service-button flex min-h-12 items-center justify-center bg-brand px-4 text-brand-on">{t('signIn')}</Link>
            </> : settings === null ? <>
                <p role="alert">{t('loadError')}</p>
                <div className={sheet.actions}><button type="button" className="service-button" onClick={onReload}>{t('reload')}</button></div>
            </> : <>
                <p className={sheet.quiet}>{markets ? t('summary', { build: buildName ?? '', market: markets.map(market => t(`market${market}`)).join(' · '), count: MAILING_PICKS_PER_MARKET }) : t('buildMissing')}</p>
                <p className={sheet.quiet}>{t('letters')}</p>
                {picks.length > 0 && <div>
                    <p className={sheet.quiet}>{t('picksNow')}</p>
                    {picks.map(market => <div key={market.country}>
                        {picks.length > 1 && <h3 className={sheet.market}>{market.label}</h3>}
                        <StockTable t={discoveryText} market={market} onOpen={(country, stock) => { close(); onOpenStock(country, stock); }} />
                    </div>)}
                </div>}
                {unsaved && <p className={sheet.quiet}>{t('note')}</p>}
                {settled ? <p className={sheet.recipient}>
                    <span className={sheet.quiet}>{t('recipient')}</span> {settings?.pendingRecipient ?? settings?.recipient}
                    {stateLabel && <span className={styles.mailState} data-state={state}>{stateLabel}</span>}
                </p> : <div>
                    <p className={sheet.quiet}>{t('recipient')}{stateLabel && <span className={styles.mailState} data-state={state}>{stateLabel}</span>}</p>
                    <div className={sheet.field}>
                        <input aria-label={t('emailLabel')} name="email" type="email" required maxLength={254} autoComplete="email"
                            value={address} disabled={busy || !settings} onChange={event => setEmail(event.target.value)} />
                        {!token && <button type="submit" disabled={busy || !settings} data-busy={pending === 'subscribe' || undefined}
                            className="service-button min-h-12 bg-brand px-3 text-brand-on">{t(pending === 'subscribe' ? 'requesting' : 'subscribe')}</button>}
                    </div>
                </div>}
                {settings?.pendingRecipient && <p className={sheet.quiet}>{settings.cloudflarePending ? t('pendingCloudflare') : t('pendingLink')}</p>}
                {(token || settled || settings?.recipientNeedsVerification) && <div className={sheet.actions}>
                    {token ? <button type="button" disabled={busy} data-busy={pending === 'confirm' || undefined} onClick={() => void run('confirm')}
                        className="service-button bg-brand text-brand-on">{t('confirm')}</button>
                    : settings?.pendingRecipient && settings.cloudflarePending ? <button type="button" disabled={busy} data-busy={pending === 'check-verification' || undefined}
                        onClick={() => void run('check-verification')} className="service-button">{t('checkVerification')}</button>
                    : subscribed && <button type="button" disabled={busy} data-busy={pending === 'send-now' || undefined} onClick={() => void run('send-now')}
                        className="service-button">{t(pending === 'send-now' ? 'requesting' : 'sendTest')}</button>}
                    {(settled || settings?.recipientNeedsVerification) && <button type="button" disabled={busy} data-busy={pending === 'unsubscribe' || undefined}
                        onClick={() => void run('unsubscribe')} className="service-button">{t('unsubscribe')}</button>}
                </div>}
                <p role="status" aria-live="polite">{status && !status.error && status.message}</p>
                {status?.error && <p role="alert">{status.message}</p>}
            </>}
        </ToolSheet>}
    </>;
}
